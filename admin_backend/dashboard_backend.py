from fastapi import APIRouter
from firebase_admin import firestore
import requests
import os
from dotenv import load_dotenv
from firebase_client import db

load_dotenv()

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

REPO = os.getenv("GITHUB_REPO")
FOLDER = os.getenv("GITHUB_FOLDER")
BRANCH = os.getenv("GITHUB_BRANCH")


# --------------------------
# GitHub Helper
# --------------------------
def get_github_files():
    url = f"https://api.github.com/repos/{REPO}/contents/{FOLDER}"
    headers = {"Accept": "application/vnd.github+json"}

    try:
        res = requests.get(url, headers=headers)
        if res.status_code != 200:
            return []
        return [item for item in res.json() if item.get("type") == "file"]
    except:
        return []


# --------------------------
# Dashboard Root
# --------------------------
@router.get("/")
def dashboard_root():
    return {"status": "success", "message": "dashboard online"}


# -----------------------------------------------------
# ✔ FIXED — MATCHES FRONTEND EXACTLY
# -----------------------------------------------------
@router.get("/stats")
def get_stats():
    files = get_github_files()
    total = len(files)

    embedded = 0
    pending = 0

    for file in files:
        fname = file["name"]

        q = db.collection("documents") \
              .where("fileName", "==", fname) \
              .limit(1).stream()

        found = False
        for _ in q:
            found = True
            break

        if found:
            embedded += 1
        else:
            pending += 1

    return {
        "status": "success",
        "total_documents": total,
        "embedded_documents": embedded,
        "pending_documents": pending,
        "peak_day": "Thursday",
    }


# -----------------------------------------------------
# ✔ FIXED — FRONTEND EXPECTS /dashboard/activity
# -----------------------------------------------------
@router.get("/activity")
def get_recent_activity(limit: int = 20):
    try:
        logs = (
            db.collection("activity_logs")
            .order_by("timestamp", direction=firestore.Query.DESCENDING)
            .limit(limit)
            .stream()
        )
        results = []

        for doc in logs:
            item = doc.to_dict()
            if item.get("timestamp"):
                item["timestamp"] = item["timestamp"].isoformat()
            item["id"] = doc.id
            results.append(item)

        return {"status": "success", "activities": results}

    except Exception as e:
        return {"status": "error", "message": str(e)}


# -----------------------------------------------------
# ✔ Weekly activity placeholder (frontend requires it)
# -----------------------------------------------------
@router.get("/weekly")
def get_weekly():
    return {
        "status": "success",
        "weeklyActivity": [
            {"day": "Mon", "queries": 0},
            {"day": "Tue", "queries": 0},
            {"day": "Wed", "queries": 0},
            {"day": "Thu", "queries": 0},
            {"day": "Fri", "queries": 0},
            {"day": "Sat", "queries": 0},
            {"day": "Sun", "queries": 0},
        ]
    }
