import os
import re
import json
import random
import base64
import requests
import asyncio
from pathlib import Path
from datetime import datetime, timezone, timedelta
from typing import Optional, Tuple

from fastapi import FastAPI, UploadFile, File, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi import Body

# text extraction libs
from PyPDF2 import PdfReader
from docx import Document

# Firestore + Admin
import firebase_admin
from firebase_admin import credentials, firestore
from google.cloud.firestore_v1.vector import Vector
from google.api_core.exceptions import AlreadyExists
from google.cloud import firestore_admin_v1

# Google GenAI client
from google import genai
from google.genai import types

# GitHub
from github import Github, Auth
from dotenv import load_dotenv

from time import time
LIST_CACHE = {"data": None, "time": 0}

# ===== Insert this near the top with other imports =====
import logging
from typing import Dict, Any

# Setup basic logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s - %(message)s"
)
logger = logging.getLogger("doc-manager")

load_dotenv()

GITHUB_TOKEN = os.getenv("GITHUB_TOKEN")
REPO = os.getenv("GITHUB_REPO")
BRANCH = os.getenv("GITHUB_BRANCH")
FOLDER = os.getenv("GITHUB_FOLDER")

# System Instructions GitHub token
SYSTEM_INS_GITHUB_TOKEN = os.getenv("SYSTEM_INS_GITHUB_TOKEN")
SYSINS_REPO = os.getenv("SYSINS_REPO")
SYSINS_BRANCH = os.getenv("SYSINS_BRANCH")
SYSINS_PATH = os.getenv("SYSINS_PATH")

# Firebase
FIREBASE_CRED_PATH = os.getenv("FIREBASE_CRED_PATH", "serviceAccountKey.json")
ARCHIVE_COLLECTION = os.getenv("ARCHIVE_COLLECTION", "archived_files")
VECTOR_COLLECTION = os.getenv("VECTOR_COLLECTION", "documents")

# Gemini
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

# File settings
CHUNK_SIZE = int(os.getenv("CHUNK_SIZE", "1000"))
CHUNK_OVERLAP = int(os.getenv("CHUNK_OVERLAP", "200"))
UPLOAD_DIR = os.getenv("UPLOAD_DIR", "uploads")
MAX_ARCHIVE_SIZE = int(os.getenv("MAX_ARCHIVE_SIZE", "900000"))

# Fallback local URL
FALLBACK_LOCAL_FILE_URL = os.getenv("FALLBACK_LOCAL_FILE_URL")

client = genai.Client(api_key=GEMINI_API_KEY)

# -----------------------
# FIREBASE INIT
# -----------------------
from firebase_client import db

# ===== Insert after db = firestore.client() =====
ACTIVITY_COLLECTION = "activity_logs"

def log_activity(action: str, actor: str = "system", meta: Optional[Dict[str, Any]] = None):
    """
    Store a structured activity entry into Firestore and log to stdout.
    action: short string (e.g. "uploaded_file", "deleted_file")
    actor: who performed it (e.g. "admin", "restored_job")
    meta: dict with optional fields: filename, github_sha, message, size, extra...
    """
    try:
        entry = {
            "action": action,
            "actor": actor,
            "meta": meta or {},
            "timestamp": firestore.SERVER_TIMESTAMP
        }
        db.collection(ACTIVITY_COLLECTION).add(entry)
        logger.info(f"Activity logged: action={action} actor={actor} meta={meta}")
    except Exception as e:
        logger.exception(f"Failed to log activity {action}: {e}")

def push_system_instructions_to_github(content: str) -> Tuple[bool, str]:
    """
    Pushes system instructions text to:
        system_instructions/system_instructions.txt

    Auto-creates the folder if it doesn't exist.
    Uses a SEPARATE GitHub token.
    """
    if not SYSTEM_INS_GITHUB_TOKEN:
        return False, "SYSTEM_INS_GITHUB_TOKEN missing"

    headers = {
        "Authorization": f"Bearer {SYSTEM_INS_GITHUB_TOKEN}",
        "User-Agent": "SysIns-Uploader",
        "Accept": "application/vnd.github.v3+json"
    }

    url = f"https://api.github.com/repos/{SYSINS_REPO}/contents/{SYSINS_PATH}"

    # check whether file exists
    get_res = requests.get(url, headers=headers)

    payload = {
        "message": "Update system instructions",
        "content": base64.b64encode(content.encode("utf-8")).decode(),
        "branch": SYSINS_BRANCH
    }

    if get_res.status_code == 200:
        payload["sha"] = get_res.json().get("sha")

    put = requests.put(url, json=payload, headers=headers)

    if put.status_code not in [200, 201]:
        return False, put.text

    return True, put.json()["content"]["sha"]




# -----------------------
# GENAI client
# -----------------------
if not GEMINI_API_KEY:
    print("⚠️ GEMINI_API_KEY not set. Cleaning/embedding calls will fail until set.")
client_genai = genai.Client(api_key=GEMINI_API_KEY)

# -----------------------
# TextCleaner (integrated version, uses client_genai)
# -----------------------
class TextCleaner:
    """Extract and clean text using local heuristics and optionally Gemini for advanced cleaning."""

    def __init__(self, genai_client):
        self.client = genai_client
        self.clean_model = "gemini-2.0-flash"

    def extract_text_from_pdf(self, pdf_path: str) -> str:
        text = ""
        try:
            with open(pdf_path, "rb") as f:
                reader = PdfReader(f)
                for page in reader.pages:
                    page_text = page.extract_text() or ""
                    text += page_text + "\n"
        except Exception as e:
            print(f"PDF extraction error: {e}")
        return text

    def extract_text_from_docx(self, path: str) -> str:
        try:
            doc = Document(path)
            return "\n".join([p.text for p in doc.paragraphs])
        except Exception as e:
            print(f"DOCX extraction error: {e}")
            return ""

    def extract_text_from_txt(self, path: str) -> str:
        try:
            with open(path, "r", encoding="utf-8", errors="ignore") as f:
                return f.read()
        except Exception as e:
            print(f"TXT extraction error: {e}")
            return ""

    def extract_text(self, filepath: str) -> str:
        ext = Path(filepath).suffix.lower()
        if ext == ".pdf":
            return self.extract_text_from_pdf(filepath)
        if ext == ".docx":
            return self.extract_text_from_docx(filepath)
        if ext in [".txt", ".md", ".py", ".csv", ".json", ".html", ".xml", ".yml", ".yaml"]:
            return self.extract_text_from_txt(filepath)
        # Unknown format: try binary->text
        try:
            with open(filepath, "rb") as f:
                return f.read().decode("utf-8", errors="ignore")
        except Exception:
            return ""

    def clean_text(self, raw_text: str, custom_instructions: Optional[str] = None) -> str:
        if not raw_text or not raw_text.strip():
            return ""

        cleaned = raw_text.replace("\r", "\n")
        cleaned = "\n".join([line.strip() for line in cleaned.splitlines() if line.strip()])

        # If Gemini available, attempt remote cleaning for better quality
        if self.client and GEMINI_API_KEY:
            prompt_intro = (
                custom_instructions
                if custom_instructions
                else (
                    "Clean the text: remove headers/footers/page numbers, fix OCR errors, "
                    "remove artifacts, correct obvious spelling/grammar issues, and return the cleaned text only."
                )
            )
            prompt = f"{prompt_intro}\n\nText to clean:\n{cleaned}"

            try:
                resp = self.client.generate(
                    model=self.clean_model,
                    messages=[{"role": "user", "content": prompt}],
                    max_output_tokens=8192
                )
                if hasattr(resp, "text"):
                    return resp.text
                if isinstance(resp, dict):
                    return resp.get("content", cleaned)
                return str(resp)
            except Exception as e:
                print(f"Gemini cleaning failed: {e} — falling back to local cleaned text.")
                return cleaned

        return cleaned


cleaner = TextCleaner(client_genai)

# -----------------------
# GITHUB client & helpers
# -----------------------
if not GITHUB_TOKEN:
    print("⚠️ GITHUB_TOKEN not set. GitHub operations will skip.")
    auth = None
else:
    auth = Auth.Token(GITHUB_TOKEN)

if auth:
    try:
        gh = Github(auth=auth)
        gh_user, gh_repo_name = REPO.split("/")
        repo_obj = gh.get_repo(REPO)
    except Exception as e:
        print(f"⚠️ Could not access GitHub repo {REPO}: {e}")
        repo_obj = None
        gh_user, gh_repo_name = REPO.split("/") if "/" in REPO else (REPO, "")
else:
    repo_obj = None
    gh_user, gh_repo_name = REPO.split("/") if "/" in REPO else (REPO, "")


def get_github_headers():
    return {
        "Authorization": f"Bearer {GITHUB_TOKEN}",
        "User-Agent": "Python-FastAPI-Document-Manager",
        "Accept": "application/vnd.github.v3+json",
    }


def github_push(path: str) -> Tuple[Optional[str], Optional[str]]:
    """
    Push a file to GitHub path and return tuple (download_url, sha).
    If repo not configured, returns (None, None).
    """
    filename = os.path.basename(path)
    if not repo_obj:
        print("GitHub not configured; skipping push.")
        return None, None
    try:
        with open(path, "rb") as f:
            content = f.read()
        encoded = base64.b64encode(content).decode()
    except Exception as e:
        print(f"Read error: {e}")
        return None, None

    url = f"https://api.github.com/repos/{REPO}/contents/{FOLDER}/{filename}"
    headers = get_github_headers()
    get_res = requests.get(url, headers=headers)

    payload = {"message": f"Update {filename}", "content": encoded, "branch": BRANCH}
    if get_res.status_code == 200:
        payload["sha"] = get_res.json().get("sha")

    try:
        res = requests.put(url, json=payload, headers=headers)
        if res.status_code not in [200, 201]:
            print(f"GitHub Push Failed ({res.status_code}): {res.text}")
            return None, None

        res_json = res.json()
        # Try to locate the sha and download_url robustly
        sha = None
        download_url = None

        content_obj = res_json.get("content")
        if isinstance(content_obj, dict):
            sha = content_obj.get("sha") or sha
            download_url = content_obj.get("download_url") or download_url

        # sometimes response includes commit; try that too
        commit_obj = res_json.get("commit")
        if isinstance(commit_obj, dict):
            sha = sha or commit_obj.get("sha")

        # fallback raw url
        if not download_url:
            download_url = f"https://raw.githubusercontent.com/{gh_user}/{gh_repo_name}/{BRANCH}/{FOLDER}/{filename}"

        print(f"Successfully pushed to GitHub: {filename} (sha={sha})")
        return download_url, sha
    except Exception as e:
        print(f"GitHub push exception: {e}")
        return None, None
    
def cleanup_old_archives():
    try:
        now = datetime.now(timezone.utc)
        cutoff = now - timedelta(days=7)

        docs = db.collection(ARCHIVE_COLLECTION).where("deleted_at", "<", cutoff).stream()

        deleted = 0
        for doc in docs:
            doc.reference.delete()
            deleted += 1

        if deleted > 0:
            print(f"🧹 Auto-clean: {deleted} old archives deleted")

    except Exception as e:
        print("Cleanup error:", e)



def github_delete(filename: str):
    if not repo_obj:
        print("GitHub not configured; skipping delete.")
        return False
    url = f"https://api.github.com/repos/{REPO}/contents/{FOLDER}/{filename}"
    headers = get_github_headers()
    try:
        info_res = requests.get(url, headers=headers)
        if info_res.status_code != 200:
            print(f"File not found on GitHub: {filename}")
            return False
        sha = info_res.json().get("sha")
        res = requests.delete(
            url, json={"message": f"Delete {filename}", "sha": sha, "branch": BRANCH}, headers=headers
        )
        if res.status_code not in [200, 204]:
            print(f"Delete failed ({res.status_code}): {res.text}")
            return False
        print(f"Deleted from GitHub: {filename}")
        return True
    except Exception as e:
        print(f"GitHub delete exception: {e}")
        return False


def github_list_files():
    if not repo_obj:
        return []
    try:
        url = f"https://api.github.com/repos/{REPO}/contents/{FOLDER}"
        headers = get_github_headers()
        res = requests.get(url, headers=headers)
        if res.status_code != 200:
            print(f"Failed to list files: {res.text}")
            return []
        files = []
        for item in res.json():
            if item.get("type") != "file":
                continue
            filename = item["name"]
            commit_url = f"https://api.github.com/repos/{REPO}/commits?path={FOLDER}/{filename}&page=1&per_page=1"
            commit_res = requests.get(commit_url, headers=headers)
            committed_at = None
            try:
                if commit_res.status_code == 200 and len(commit_res.json()) > 0:
                    committed_at = commit_res.json()[0]["commit"]["committer"]["date"]
            except Exception:
                committed_at = None
            files.append(
                {
                    "name": filename,
                    "size": item.get("size"),
                    "download_url": item.get("download_url") or FALLBACK_LOCAL_FILE_URL,
                    "sha": item.get("sha"),  # GitHub provides sha in this listing item
                    "committed_at": committed_at,
                    "type": item.get("type"),
                }
            )
        return files
    except Exception as e:
        print(f"Error listing files: {e}")
        return []


# -----------------------
# Embedding function (GenAI)
# -----------------------
def get_embedding(text: str):
    text = text.replace("\n", " ")
    try:
        response = client_genai.models.embed_content(
            model="text-embedding-004",
            contents=text,
            config=types.EmbedContentConfig(task_type="RETRIEVAL_DOCUMENT", title="Doc chunk"),
        )
        return response.embeddings[0].values
    except Exception as e:
        print(f"Embedding error: {e}")
        raise


# -----------------------
# Firestore index creation & chunk upsert
# -----------------------
def create_vector_index(project_id: str, database_id: str, collection_name: str, dimension: int = 768) -> bool:
    client = firestore_admin_v1.FirestoreAdminClient()
    parent = f"projects/{project_id}/databases/{database_id}/collectionGroups/{collection_name}"

    index = firestore_admin_v1.Index()
    index.query_scope = firestore_admin_v1.Index.QueryScope.COLLECTION

    name_field = firestore_admin_v1.Index.IndexField()
    name_field.field_path = "__name__"
    name_field.order = firestore_admin_v1.Index.IndexField.Order.ASCENDING

    vector_field = firestore_admin_v1.Index.IndexField()
    vector_field.field_path = "embedding"
    vector_field.vector_config = firestore_admin_v1.Index.IndexField.VectorConfig(dimension=dimension, flat={})

    index.fields = [name_field, vector_field]

    try:
        operation = client.create_index(parent=parent, index=index)
        print(f"Index creation started: {operation.operation.name}")
        operation.result(timeout=600)
        print("Index created and ACTIVE")
        return True
    except AlreadyExists:
        print("Index already exists")
        return True
    except Exception as e:
        print(f"Index creation error: {e}")
        return False


def chunk_text(text: str, chunk_size: int = CHUNK_SIZE, overlap: int = CHUNK_OVERLAP):
    if not text:
        return []
    chunks = []
    start = 0
    text_len = len(text)
    while start < text_len:
        end = start + chunk_size
        chunks.append(text[start:end])
        if end >= text_len:
            break
        start += chunk_size - overlap
    return chunks


def firestore_upsert_chunks(filepath: str, filename: str, collection_name: str = VECTOR_COLLECTION, custom_instructions: Optional[str] = None) -> bool:
    """
    Ingest a single file: extract -> clean -> chunk -> embed -> upsert to Firestore.
    Note: This function *does not* delete old vectors; caller should delete old vectors before calling when replacing a file.
    """
    # 1. Extract raw text
    raw_text = cleaner.extract_text(filepath)
    if not raw_text or not raw_text.strip():
        print(f"No text extracted from {filename}, skipping")
        return False

    # 2. Clean using TextCleaner (Gemini fallback to local heuristics)
    print("Cleaning extracted text...")
    cleaned_text = cleaner.clean_text(raw_text, custom_instructions=custom_instructions)
    if not cleaned_text or not cleaned_text.strip():
        print(f"Cleaned text empty for {filename}, skipping")
        return False

    # 3. Chunk cleaned text
    chunks = chunk_text(cleaned_text)
    if not chunks:
        print(f"No chunks created for {filename}")
        return False

    # 4. Ensure index exists (tries to use service account project_id)
    project_id = None
    try:
        with open(FIREBASE_CRED_PATH) as f:
            sa = json.load(f)
            project_id = sa.get("project_id")
    except Exception:
        project_id = None

    # 3. Ensure index exists (DISABLED because FirestoreAdminClient requires ADC)
    print("Skipping vector index creation (assumed already created).")


    # 5. Create and commit batch writes (embeddings)
    batch = db.batch()
    batch_count = 0
    for i, chunk in enumerate(chunks):
        try:
            vec = get_embedding(chunk)
        except Exception:
            print("Embedding failed for chunk; aborting file ingestion.")
            return False

        doc_ref = db.collection(collection_name).document()
        doc_data = {
            "fileName": filename,
            "content": chunk,
            "chunkIndex": i,
            "totalChunks": len(chunks),
            "timestamp": firestore.SERVER_TIMESTAMP,
            "githubUrl": None,
            "embedding": Vector(vec),
        }
        batch.set(doc_ref, doc_data)
        batch_count += 1

        if batch_count >= 20:
            batch.commit()
            batch = db.batch()
            batch_count = 0
            print(f"Saved {i+1}/{len(chunks)} chunks for {filename}")

    if batch_count > 0:
        batch.commit()

    print(f"Upserted {len(chunks)} chunks for {filename} into collection '{collection_name}'")
    return True


def firestore_delete_file_vectors(filename: str, collection_name: str = VECTOR_COLLECTION) -> bool:
    """
    Robust deletion of vector chunks for a given filename.
    This function attempts:
      - exact match
      - normalized match (lowercase, underscores)
      - fuzzy contains match (normalized)
    """
    try:
        filename_norm = filename.strip().lower().replace(" ", "_")
        col = db.collection(collection_name)

        deleted = 0

        # Pass 1 — Exact match
        try:
            q1 = col.where("fileName", "==", filename).stream()
            for doc in q1:
                doc.reference.delete()
                deleted += 1
        except Exception:
            pass

        # Pass 2 — Normalized match
        try:
            q2 = col.where("fileName", "==", filename_norm).stream()
            for doc in q2:
                doc.reference.delete()
                deleted += 1
        except Exception:
            pass

        # Pass 3 — Fuzzy contains
        try:
            for doc in col.stream():
                data = doc.to_dict()
                name = str(data.get("fileName", "")).lower().replace(" ", "_")
                if filename_norm in name and name != "":
                    doc.reference.delete()
                    deleted += 1
        except Exception:
            pass

        print(f"🔥 Hard delete completed — removed {deleted} vector chunks for: {filename}")
        return True
    except Exception as e:
        print(f"❌ Error deleting vector docs: {e}")
        return False


def normalize_filename(name: str) -> str:
    return name.strip().replace(" ", "_")


def purge_archive_if_exists(filename: str) -> bool:
    """Remove archived file(s) if present (exact id or fuzzy match)."""
    try:
        norm = normalize_filename(filename)
        archive_ref = db.collection(ARCHIVE_COLLECTION)

        # 1. Try by exact normalized doc id
        doc = archive_ref.document(norm).get()
        if doc.exists:
            archive_ref.document(norm).delete()
            print(f"🧹 Archive cleaned (by id): {norm}")
            return True

        # 2. Try fuzzy match on name field
        deleted_any = False
        try:
            q = archive_ref.where("name", "==", filename).stream()
            for d in q:
                d.reference.delete()
                deleted_any = True
                print(f"🧹 Archive cleaned (fuzzy name): {filename}")
        except Exception:
            pass

        # 3. Try normalized name match
        if not deleted_any:
            try:
                q2 = archive_ref.stream()
                for d in q2:
                    data = d.to_dict()
                    name = str(data.get("name", "")).strip().lower().replace(" ", "_")
                    if name == norm:
                        d.reference.delete()
                        deleted_any = True
                        print(f"🧹 Archive cleaned (normalized match): {filename}")
            except Exception:
                pass

        return deleted_any
    except Exception as e:
        print("Archive purge error:", e)
        return False
    
def index_status(collection: str = Query(VECTOR_COLLECTION)):
    try:
        docs = list(db.collection(collection).limit(1).stream())
        if len(docs) == 0:
            return {"status": "success", "index_state": "empty", "message": f"No vectors stored in '{collection}' collection."}
        else:
            cnt = sum(1 for _ in db.collection(collection).stream())
            return {"status": "success", "index_state": "filled", "count": cnt, "message": f"Vectors exist in '{collection}' collection."}
    except Exception as e:
        return {"status": "error", "message": str(e)}
    
def sanitize(name):
    name = re.sub(r"[^\w\s-]", "", name.lower())
    name = re.sub(r"\s+", "_", name).strip("_")
    if not name:
        name = "untitled"
    return name[:60] + ".txt"


# -----------------------
# FastAPI app and endpoints
# -----------------------
app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

from fastapi.middleware.cors import CORSMiddleware
from fastapi import Request

@app.middleware("http")
async def auto_cleanup(request: Request, call_next):
    # Run cleanup non-blocking or with quick try
    cleanup_old_archives()
    response = await call_next(request)
    return response


# -----------------------
# Load Dashboard Router
# -----------------------
from dashboard_backend import router as dashboard_router
app.include_router(dashboard_router)

# Logging to confirm router registration
print("🔗 Dashboard router loaded with routes:")
for r in app.routes:
    if "/dashboard" in r.path:
        print("   ➤", r.path)

@app.get("/system-instructions/get")
def get_system_instructions():
    try:
        raw_url = f"https://raw.githubusercontent.com/{SYSINS_REPO}/{SYSINS_BRANCH}/{SYSINS_PATH}"
        res = requests.get(raw_url)

        if res.status_code != 200:
            return {"status": "error", "message": "System instructions file not found on GitHub"}

        return {"status": "success", "content": res.text}

    except Exception as e:
        return {"status": "error", "message": str(e)}




@app.post("/system-instructions/save")
def save_system_instructions(content: str = Query(...)):
    try:
        ok, info = push_system_instructions_to_github(content)

        if not ok:
            return {"status": "error", "message": info}

        # Log update
        try:
            log_activity("update_system_instructions", actor="admin", meta={
                "github_sha": info,
                "github_path": SYSINS_PATH
            })
        except:
            pass

        return {"status": "success", "sha": info}

    except Exception as e:
        return {"status": "error", "message": str(e)}



@app.post("/preview-local")
async def preview_local(file: UploadFile = File(...)):
    """
    Preview text BEFORE uploading to GitHub.
    Extracts + cleans text directly from uploaded file.
    """
    try:
        # Save temp file locally
        filename = file.filename
        temp_path = os.path.join(UPLOAD_DIR, f"preview_{filename}")
        
        with open(temp_path, "wb") as f:
            f.write(await file.read())

        # Extract raw text
        extracted = cleaner.extract_text(temp_path)
        if not extracted.strip():
            return {"status": "error", "message": "No text extracted from file"}

        # Clean text
        cleaned = cleaner.clean_text(extracted)

        return {"status": "success", "content": cleaned}

    except Exception as e:
        return {"status": "error", "message": str(e)}


# Preview endpoint (text)
@app.get("/preview")
def preview_document(filename: str = Query(...)):
    try:
        # Build GitHub RAW URL
        if gh_user and gh_repo_name:
            raw_url = f"https://raw.githubusercontent.com/{gh_user}/{gh_repo_name}/{BRANCH}/{FOLDER}/{filename}"
        else:
            raw_url = f"https://raw.githubusercontent.com/{REPO}/{BRANCH}/{FOLDER}/{filename}"

        # Bypass cache
        raw_url += f"?_t={time()}"

        res = requests.get(raw_url)
        if res.status_code != 200:
            return {"status": "error", "message": "File not found"}

        # Save temp file
        temp_path = os.path.join(UPLOAD_DIR, filename)
        with open(temp_path, "wb") as f:
            f.write(res.content)

        # If PDF → extract text
        if filename.lower().endswith(".pdf"):
            text = cleaner.extract_text(temp_path)
            if not text.strip():
                # PDF contains images only → no text
                return {
                    "status": "success",
                    "content": "⚠️ This PDF does not contain extractable text.\nUse Download to view the full document."
                }

            cleaned = cleaner.clean_text(text)
            return {"status": "success", "content": cleaned}

        # Non-PDF → normal text extraction
        text = cleaner.extract_text(temp_path)
        cleaned = cleaner.clean_text(text)
        return {"status": "success", "content": cleaned}

    except Exception as e:
        return {"status": "error", "message": str(e)}



@app.get("/")
def root():
    return {"status": "running", "service": "Document Manager API (Firestore vectors + Gemini)", "version": "3.1"}


@app.post("/upload")
async def upload_document(file: UploadFile = File(...), collection: str = Query(VECTOR_COLLECTION), custom_instructions: Optional[str] = Query(None)):
    filename = file.filename
    path = os.path.join(UPLOAD_DIR, filename)
    try:
        with open(path, "wb") as f:
            content = await file.read()
            f.write(content)
        print(f"File saved locally: {filename}")

        # 1. Push to GitHub (optional) -> returns (download_url, sha)
        github_url, sha = github_push(path)

        # 2. Delete old vectors for this filename (prevent duplicates)
        try:
            firestore_delete_file_vectors(filename, collection_name=collection)
        except Exception:
            pass

        # 3. Upsert cleaned chunks to Firestore
        ok = firestore_upsert_chunks(path, filename, collection_name=collection, custom_instructions=custom_instructions)
        if not ok:
            return {"status": "error", "message": "Failed to upsert cleaned chunks to Firestore"}

        # 4. Save metadata for files (including sha)
        meta = {
            "name": filename,
            "size": os.path.getsize(path),
            "uploaded_at": datetime.now(timezone.utc),
            "github_url": github_url,
            "github_sha": sha
        }
        # store metadata (merge to preserve other fields)
        db.collection("files_metadata").document(filename).set(meta, merge=True)

                # Log upload activity
        try:
            log_activity("upload_file", actor="web_ui", meta={
                "filename": filename,
                "size": meta["size"],
                "github_url": github_url,
                "github_sha": sha
            })
        except Exception:
            pass


        # 5. Purge archive if any lingering entry exists
        purge_archive_if_exists(filename)

        return {"status": "success", "message": f"Uploaded {filename} and stored chunks in Firestore", "github_url": github_url, "github_sha": sha}
    except Exception as e:
        print(f"Upload error: {e}")
        return {"status": "error", "message": str(e)}


@app.get("/list")
def list_documents():
    try:
        files = github_list_files() if repo_obj else []
        return {"status": "success", "files": files, "count": len(files)}
    except Exception as e:
        print(f"List error: {e}")
        return {"status": "error", "message": str(e), "files": []}


@app.get("/sync")
def sync_github_to_vector(collection: str = Query(VECTOR_COLLECTION)):
    """
    Sync GitHub -> Firestore vector index.
    - Only re-ingests files whose GitHub SHA changed OR
      if vectors are missing OR the file still exists in archive.
    - Uses a local fallback path when download_url isn't provided.
    """
    try:
        files = github_list_files()
        processed = []
        skipped = []

        for f in files:
            filename = f.get("name")
            if not filename:
                continue

            sha = f.get("sha")
            download_url = f.get("download_url") or "/mnt/data/ac2077c4-e3a4-4560-9e3f-ec88cfdf914b.png"

            # Only handle supported file types
            if not any(filename.lower().endswith(ext) for ext in ["pdf", "txt", "docx", "md", "json", "csv"]):
                skipped.append(filename)
                continue

            # 1) Check metadata SHA to avoid reprocessing unchanged files
            meta_doc = db.collection("files_metadata").document(filename).get()
            meta_sha = None
            if meta_doc.exists:
                try:
                    meta_sha = meta_doc.to_dict().get("github_sha")
                except Exception:
                    meta_sha = None

            # 2) Check whether vectors already exist for this filename
            vectors_exist = False
            try:
                q = db.collection(collection).where("fileName", "==", filename).limit(1).stream()
                for _ in q:
                    vectors_exist = True
                    break
            except Exception:
                vectors_exist = False

            # 3) Check whether this file is still in archive
            archived = False
            try:
                arch_doc = db.collection(ARCHIVE_COLLECTION).document(normalize_filename(filename)).get()
                if arch_doc.exists:
                    archived = True
            except Exception:
                archived = False

            # 4) Decide whether to skip: skip only when SHA matches AND vectors exist AND not archived.
            if meta_sha and sha and meta_sha == sha and vectors_exist and not archived:
                skipped.append(filename)
                continue
            # Otherwise we must (re)ingest the file:
            # - New file (no metadata)
            # - SHA changed
            # - SHA same but vectors missing
            # - File stuck in archive

            # 5) Download file content.
            file_bytes = None
            try:
                # If download_url looks like an HTTP/HTTPS URL, use requests
                if str(download_url).lower().startswith("http"):
                    resp = requests.get(download_url)
                    if resp.status_code == 200:
                        file_bytes = resp.content
                    else:
                        print(f"Sync: failed to download {filename} from {download_url} (status {resp.status_code})")
                else:
                    # Treat as local path (developer note: our environment will transform this if needed)
                    local_path = os.path.abspath(download_url)
                    if os.path.exists(local_path):
                        with open(local_path, "rb") as rf:
                            file_bytes = rf.read()
                    else:
                        print(f"Sync: local fallback path not found: {local_path}")
            except Exception as e:
                print(f"Sync download error for {filename}: {e}")

            if not file_bytes:
                skipped.append(filename)
                continue

            # Save locally for processing
            local_path = os.path.join(UPLOAD_DIR, filename)
            try:
                with open(local_path, "wb") as out_f:
                    out_f.write(file_bytes)
            except Exception as e:
                print(f"Sync: error writing local file {local_path}: {e}")
                skipped.append(filename)
                continue

            # 6) Defensive delete of old vectors to avoid duplicates
            try:
                firestore_delete_file_vectors(filename, collection_name=collection)
            except Exception as e:
                print(f"Sync: error deleting old vectors for {filename}: {e}")

            # 7) Ingest (clean -> chunk -> embed -> upsert)
            ok = False
            try:
                ok = firestore_upsert_chunks(local_path, filename, collection_name=collection)
            except Exception as e:
                print(f"Sync ingest error for {filename}: {e}")
                ok = False

            # 8) Purge archive entry if present (ensure archived entry removed)
            try:
                purge_archive_if_exists(filename)
            except Exception as e:
                print(f"Sync: purge archive error for {filename}: {e}")

            # 9) Update metadata with latest SHA (if available)
            try:
                meta_update = {"name": filename, "updated_at": firestore.SERVER_TIMESTAMP}
                if sha:
                    meta_update["github_sha"] = sha
                db.collection("files_metadata").document(filename).set(meta_update, merge=True)
            except Exception as e:
                print(f"Sync: metadata update error for {filename}: {e}")

            if ok:
                processed.append(filename)
            else:
                skipped.append(filename)

        return {"status": "success", "processed": processed, "skipped": skipped, "message": "Sync completed"}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.delete("/delete")
def delete_document(filename: str = Query(...), collection: str = Query(VECTOR_COLLECTION)):
    doc_ref = None
    try:
        meta_url = f"https://api.github.com/repos/{REPO}/contents/{FOLDER}/{filename}"
        headers = get_github_headers()
        info_res = requests.get(meta_url, headers=headers)
        if info_res.status_code != 200:
            return {"status": "error", "message": "File not found on GitHub"}
        info = info_res.json()
        download_url = info.get("download_url")
        file_size = info.get("size", 0)
        if file_size > MAX_ARCHIVE_SIZE:
            return {"status": "error", "message": f"File too large for archive (>{MAX_ARCHIVE_SIZE} bytes)"}
        file_res = requests.get(download_url)
        if file_res.status_code != 200:
            return {"status": "error", "message": "Could not download file content"}

        file_content_bytes = file_res.content
        norm = normalize_filename(filename)
        doc_ref = db.collection(ARCHIVE_COLLECTION).document(norm)
        doc_ref.set(
            {
                "name": filename,
                "size": file_size,
                "download_url": download_url,
                "deleted_at": datetime.now(timezone.utc),
                "file_blob": file_content_bytes,
            }
        )
        print(f"Archived to Firestore: {filename}")

        # Delete from GitHub
        if not github_delete(filename):
            try:
                doc_ref.delete()
            except:
                pass
            return {"status": "error", "message": "Failed to delete from GitHub"}

        # Delete vector docs
        firestore_delete_file_vectors(filename, collection_name=collection)

        # Log deletion (archive + delete)
        try:
            log_activity("delete_file", actor="web_ui", meta={
                "filename": filename,
                "size": file_size,
                "download_url": download_url
            })
        except Exception:
            pass


        return {"status": "success", "message": f"Archived and deleted {filename}"}
    except Exception as e:
        print(f"Delete error: {e}")
        if doc_ref:
            try:
                doc_ref.delete()
            except:
                pass
        return {"status": "error", "message": str(e)}


@app.post("/update-file")
async def update_file(
    filename: str = Query(...),
    collection: str = Query(VECTOR_COLLECTION),
    file: UploadFile = File(...)
):
    """
    Replace an existing file:
    - Upload new version to GitHub
    - Remove old vector chunks
    - Re-ingest cleaned + chunked + embedded vectors
    - Remove archive entry if present
    """
    try:
        normalized = normalize_filename(filename)

        # Save new uploaded file temporarily
        local_path = os.path.join(UPLOAD_DIR, normalized)
        with open(local_path, "wb") as f:
            f.write(await file.read())

        print(f"Replacing existing file: {normalized}")

        # Push new version to GitHub
        github_url, sha = github_push(local_path)
        if not github_url:
            return {"status": "error", "message": "Failed to push updated file to GitHub"}

        # Remove old vectors
        firestore_delete_file_vectors(filename, collection_name=collection)

        # Ingest the updated file
        ok = firestore_upsert_chunks(local_path, filename, collection_name=collection)
        if not ok:
            return {"status": "error", "message": "Failed to process new file version"}

        # Update metadata
        db.collection("files_metadata").document(filename).set({
            "name": filename,
            "github_sha": sha,
            "updated_at": firestore.SERVER_TIMESTAMP
        }, merge=True)

        try:
            log_activity("update_file", actor="web_ui", meta={
                "filename": filename,
                "github_sha": sha,
                "github_url": github_url
            })
        except Exception:
            pass


        # Remove from archive if needed
        purge_archive_if_exists(filename)

        return {"status": "success", "message": f"Updated file {filename} successfully", "github_url": github_url, "github_sha": sha}
    except Exception as e:
        print("Update file error:", e)
        return {"status": "error", "message": str(e)}
    

@app.post("/update-file-raw")
async def update_file_raw(
    filename: str = Query(...),
    content: str = Body(..., embed=True),
    collection: str = Query(VECTOR_COLLECTION)
):
    """
    Update a text file using raw text.
    """
    try:
        normalized = normalize_filename(filename)
        local_path = os.path.join(UPLOAD_DIR, normalized)

        # Save raw text to file
        with open(local_path, "w", encoding="utf-8") as f:
            f.write(content)

        # GitHub URL
        url = f"https://api.github.com/repos/{REPO}/contents/{FOLDER}/{filename}"
        headers = get_github_headers()

        # Read existing SHA
        get_res = requests.get(url, headers=headers)
        if get_res.status_code != 200:
            return {"status": "error", "message": "File not found on GitHub"}

        sha = get_res.json().get("sha")

        # Update GitHub
        payload = {
            "message": f"Update {filename}",
            "content": base64.b64encode(content.encode("utf-8")).decode(),
            "sha": sha,
            "branch": BRANCH,
        }

        push = requests.put(url, json=payload, headers=headers)
        if push.status_code not in [200, 201]:
            return {"status": "error", "message": push.text}

        # Log success
        try:
            log_activity("update_file_raw", actor="web_ui", meta={
                "filename": filename,
                "github_sha": push.json()["content"]["sha"],
            })
        except Exception:
            pass
        # Delete old vectors
        firestore_delete_file_vectors(filename, collection_name=collection)

        # Re-ingest new chunks
        ok = firestore_upsert_chunks(local_path, filename, collection_name=collection)
        if not ok:
            return {"status": "error", "message": "Vector ingestion failed"}

        # Update metadata
        db.collection("files_metadata").document(filename).set({
            "name": filename,
            "github_sha": push.json()["content"]["sha"],
            "updated_at": firestore.SERVER_TIMESTAMP
        }, merge=True)

        purge_archive_if_exists(filename)

        try:
            log_activity("update_file_raw", actor="web_ui", meta={
                "filename": filename,
                "github_sha": push.json()["content"]["sha"],
            })
        except Exception:
            pass


        return {"status": "success", "message": f"Updated {filename}"}

    except Exception as e:
        print("RAW UPDATE ERROR:", e)
        return {"status": "error", "message": str(e)}




@app.post("/restore")
def restore_file(filename: str = Query(...), collection: str = Query(VECTOR_COLLECTION)):
    try:
        doc_ref = db.collection(ARCHIVE_COLLECTION).document(normalize_filename(filename))
        doc = doc_ref.get()
        if not doc.exists:
            return {"status": "error", "message": "File not found in archive"}
        entry = doc.to_dict()
        file_blob = entry.get("file_blob")
        if not file_blob:
            return {"status": "error", "message": "File content missing in DB"}

        restored_path = os.path.join(UPLOAD_DIR, filename)
        with open(restored_path, "wb") as f:
            f.write(file_blob)
        print(f"Restored to disk: {filename}")

        # Push back to GitHub (returns download_url, sha)
        github_url, sha = github_push(restored_path)

        # Purge other archive entries with this file name
        purge_archive_if_exists(filename)

        # Re-ingest into Firestore (clean + chunk + embed)
        # Remove old vectors first (defensive)
        firestore_delete_file_vectors(filename, collection_name=collection)
        ok = firestore_upsert_chunks(restored_path, filename, collection_name=collection)
        if not ok:
            return {"status": "error", "message": "Firestore upsert failed during restore"}

        # Update metadata
        db.collection("files_metadata").document(filename).set({
            "name": filename,
            "github_sha": sha,
            "updated_at": firestore.SERVER_TIMESTAMP
        }, merge=True)

        try:
            log_activity("restore_file", actor="web_ui", meta={
                "filename": filename,
                "github_sha": sha,
                "github_url": github_url
            })
        except Exception:
            pass


        doc_ref.delete()
        return {"status": "success", "message": f"Restored {filename} successfully", "github_url": github_url}
    except Exception as e:
        print(f"Restore error: {e}")
        return {"status": "error", "message": str(e)}


@app.get("/archive")
def get_archive():
    try:
        docs = db.collection(ARCHIVE_COLLECTION).stream()
        files = []
        for d in docs:
            data = d.to_dict()
            if "file_blob" in data:
                del data["file_blob"]
            if "deleted_at" in data and data["deleted_at"]:
                data["deleted_at"] = data["deleted_at"].isoformat()
            files.append(data)
        return {"status": "success", "files": files, "count": len(files)}
    except Exception as e:
        print(f"Archive list error: {e}")
        return {"status": "error", "files": [], "message": str(e)}


@app.post("/text-files/suggest-name")
async def suggest_name_llm(payload: dict = Body(...)):
    text = (payload.get("content") or "").strip()

    if len(text) < 20:
        # Fallback for very short text
        return {"status": "success", "filename": sanitize("my_text")}

    try:
        # Gemini 2.0 Flash → best for fast naming
        prompt = f"""
Generate a short, clean filename (3–6 words) based on this text.
Rules:
- lowercase
- no special characters
- use underscores instead of spaces
- no explanation, output filename only (no quotes)
- always end with .txt

TEXT:
{text[:400]}
"""

        resp = client.responses.create(
            model="gemini-2.0-flash",
            contents=prompt
        )

        raw = resp.text.strip()
        filename = sanitize(raw)

        return {"status": "success", "filename": filename}

    except Exception as e:
        print("LLM suggest error:", e)
        # minimal fallback
        return {"status": "success", "filename": sanitize(text[:40])}

@app.post("/text-files/create-or-update")
def create_or_update_text_file(payload: dict = Body(...)):
    """
    Body: { "filename": "my.txt", "content": "..." }
    Creates or updates a TXT file:
      - writes local file
      - pushes to GitHub
      - deletes old vectors
      - re-ingests cleaned chunks -> Firestore vectors
      - updates files_metadata
    """
    try:
        filename = payload.get("filename", "").strip()
        content = payload.get("content", "")

        if not filename:
            return {"status": "error", "message": "filename is required"}

        # force .txt
        if not filename.lower().endswith(".txt"):
            filename += ".txt"

        local_path = os.path.join(UPLOAD_DIR, filename)
        with open(local_path, "w", encoding="utf-8") as f:
            f.write(content)

        # GitHub push
        github_url, sha = github_push(local_path)

        # Delete old vectors
        try:
            firestore_delete_file_vectors(filename, collection_name=VECTOR_COLLECTION)
        except Exception as e:
            print("vector delete warn:", e)

        # Ingest new chunks
        ok = firestore_upsert_chunks(local_path, filename, collection_name=VECTOR_COLLECTION)
        if not ok:
            return {"status": "error", "message": "failed to ingest vectors"}

        # Update metadata
        meta = {
            "name": filename,
            "size": os.path.getsize(local_path),
            "uploaded_at": datetime.now(timezone.utc),
            "github_url": github_url or FALLBACK_LOCAL_FILE_URL,
            "github_sha": sha,
        }
        db.collection("files_metadata").document(filename).set(meta, merge=True)

        # Remove archived version if exists
        purge_archive_if_exists(filename)

        # --- Activity log: create/update text file ---
        try:
            log_activity("create_or_update_text", actor="web_ui", meta={
                "filename": filename,
                "github_url": github_url,
                "github_sha": sha,
                "size": meta["size"],
            })
        except Exception:
            pass

        return {
            "status": "success",
            "filename": filename,
            "github_url": github_url,
            "github_sha": sha,
        }


    except Exception as e:
        print("create-or-update error:", e)
        return {"status": "error", "message": str(e)}
    
@app.get("/dashboard/activity")
def get_recent_activity(limit: int = 20):
    """
    Returns the newest activity logs for the dashboard.
    """
    try:
        logs = (
            db.collection(ACTIVITY_COLLECTION)
            .order_by("timestamp", direction=firestore.Query.DESCENDING)
            .limit(limit)
            .stream()
        )

        results = []
        for doc in logs:
            item = doc.to_dict()
            if "timestamp" in item and item["timestamp"]:
                item["timestamp"] = item["timestamp"].isoformat()
            item["id"] = doc.id
            results.append(item)

        return {"status": "success", "activities": results}

    except Exception as e:
        return {"status": "error", "message": str(e)}


# Only for local dev
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
