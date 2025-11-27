import React, { useState, useMemo, useEffect } from "react";
import { Eye, Trash2, RotateCw, PenSquare, X, AlertCircle } from "lucide-react";

// --- UTILS ---
function formatBytes(bytes, decimals = 2) {
  if (!+bytes) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

function formatRelativeTime(timestamp) {
  const diff = (timestamp - Date.now()) / 1000;
  if (Math.abs(diff) < 60) return 'just now';
  if (Math.abs(diff) < 3600) return `${Math.abs(Math.round(diff / 60))}m ago`;
  if (Math.abs(diff) < 86400) return `${Math.abs(Math.round(diff / 3600))}h ago`;
  return `${Math.abs(Math.round(diff / 86400))}d ago`;
}

function formatDateTime(timestamp) {
  return new Date(timestamp).toLocaleString();
}

function useDebounce(value, delay) {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

function useApp() {
  const addToast = (message, type) => {
    alert(`${type.toUpperCase()}: ${message}`);
  };
  return { addToast };
}

// --- UI COMPONENTS ---
const Button = ({ children, onClick, variant = "primary", disabled, className = "", ...props }) => {
  const baseStyles = "inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-md transition-colors focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed";
  const variants = {
    primary: "bg-blue-600 text-white hover:bg-blue-700",
    secondary: "bg-white text-neutral-700 border border-neutral-300 hover:bg-neutral-50",
    danger: "bg-red-600 text-white hover:bg-red-700",
  };
  return (
    <button onClick={onClick} disabled={disabled} className={`${baseStyles} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
};

const Input = ({ className = "", ...props }) => (
  <input className={`block w-full rounded-md border-neutral-300 shadow-sm focus:border-blue-500 sm:text-sm border p-2 ${className}`} {...props} />
);

const StatusBadge = ({ status }) => {
  const styles = {
    embedded: "bg-green-100 text-green-800",
    processing: "bg-yellow-100 text-yellow-800",
    failed: "bg-red-100 text-red-800",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${styles[status] || "bg-gray-100 text-gray-800"}`}>
      {status}
    </span>
  );
};

const Modal = ({ isOpen, onClose, title, children, footer, size = "medium" }) => {
  if (!isOpen) return null;
  const sizeClasses = { medium: "max-w-lg", large: "max-w-2xl", xl: "max-w-4xl" };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className={`bg-white rounded-xl shadow-xl w-full ${sizeClasses[size]} flex flex-col max-h-[90vh]`}>
        <div className="flex items-center justify-between p-6 border-b">
          <h3 className="text-lg font-semibold text-neutral-900">{title}</h3>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-500 p-1 rounded-full hover:bg-neutral-100">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
        {footer && <div className="p-6 border-t bg-neutral-50 rounded-b-xl flex justify-end gap-3">{footer}</div>}
      </div>
    </div>
  );
};

const EmptyState = ({ title, description }) => (
  <div className="text-center py-12 bg-neutral-800 rounded-lg border border-dashed border-neutral-700">
    <AlertCircle className="w-12 h-12 mx-auto text-neutral-600" />
    <h3 className="mt-2 text-sm font-semibold text-neutral-200">{title}</h3>
    <p className="mt-1 text-sm text-neutral-400">{description}</p>
  </div>
);

// --- HELPERS ---
function detectType(ext) {
  if (!ext) return "document";
  ext = ext.toLowerCase();
  if (ext === "pdf") return "pdf";
  if (["txt", "md", "json", "csv"].includes(ext)) return "text";
  if (["png", "jpeg", "jpg", "gif"].includes(ext)) return "image";
  return "document";
}

function FileIcon({ type }) {
  const colors = { pdf: "text-red-500", text: "text-blue-500", image: "text-purple-500", document: "text-green-600" };
  return <span className={colors[type] || "text-gray-500"}>📄</span>;
}

function SkeletonRow() {
  return (
    <tr className="animate-pulse bg-neutral-800">
      <td className="px-4 py-3"><div className="w-4 h-4 bg-neutral-700 rounded" /></td>
      <td className="px-4 py-3"><div className="w-40 h-4 bg-neutral-700 rounded" /></td>
      <td className="px-4 py-3"><div className="w-20 h-4 bg-neutral-700 rounded" /></td>
      <td className="px-4 py-3"><div className="w-16 h-4 bg-neutral-700 rounded" /></td>
      <td className="px-4 py-3"><div className="w-20 h-4 bg-neutral-700 rounded" /></td>
      <td className="px-4 py-3"><div className="w-28 h-4 bg-neutral-700 rounded" /></td>
      <td className="px-4 py-3"><div className="w-20 h-4 bg-neutral-700 rounded" /></td>
      <td className="px-4 py-3"><div className="w-16 h-4 bg-neutral-700 rounded" /></td>
    </tr>
  );
}

// --- EDIT MODAL ---
function EditModal({ doc, isOpen, onClose, onUpdated }) {
  const { addToast } = useApp();
  const [mode, setMode] = useState("text");
  const [loading, setLoading] = useState(false);
  const [textValue, setTextValue] = useState("");
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!isOpen) {
      setMode("text");
      setTextValue("");
      setFile(null);
      setLoading(false);
      setSaving(false);
      setError(null);
      return;
    }

    const isText = doc && doc.type === "text";
    setMode(isText ? "text" : "upload");

    if (isText && doc) {
      let active = true;
      setLoading(true);
      setError(null);

      fetch(`http://127.0.0.1:8000/preview?filename=${encodeURIComponent(doc.name)}`)
        .then(res => res.json())
        .then(data => {
          if (!active) return;
          if (data.status === "error") {
            setError(data.message || "Failed to load file content");
            setTextValue("");
          } else {
            setTextValue(data.content || "");
            setError(null);
          }
        })
        .catch(err => {
          if (active) {
            setError("Network error: " + err.message);
            setTextValue("");
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });

      return () => { active = false; };
    }
  }, [isOpen, doc]);

  if (!doc) return null;

  async function saveText() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`http://127.0.0.1:8000/update-file-raw?filename=${encodeURIComponent(doc.name)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: textValue })
      });
      const data = await res.json();
      if (data.status === "success") {
        addToast(`Updated ${doc.name}`, "success");
        onUpdated?.();
        onClose();
      } else {
        setError(data.message || "Update failed");
      }
    } catch (err) {
      setError("Server error: " + err.message);
    } finally {
      setSaving(false);
    }
  }

  async function saveUpload() {
    if (!file) {
      setError("Please select a file");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`http://127.0.0.1:8000/update-file?filename=${encodeURIComponent(doc.name)}`, {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (data.status === "success") {
        addToast(`Updated ${doc.name}`, "success");
        onUpdated?.();
        onClose();
      } else {
        setError(data.message || "Update failed");
      }
    } catch (err) {
      setError("Server error: " + err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Update ${doc.name}`}
      size="large"
      footer={
        <div className="flex gap-3">
          {mode === "text" ? (
            <Button onClick={saveText} disabled={saving || loading}>
              {saving ? "Saving..." : "Save changes"}
            </Button>
          ) : (
            <Button onClick={saveUpload} disabled={saving}>
              {saving ? "Uploading..." : "Upload new file"}
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
        </div>
      }
    >
      <div className="p-6 space-y-4">
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
            {error}
          </div>
        )}
        
        {mode === "text" ? (
          <>
            <div className="text-sm text-neutral-700 bg-blue-50 p-3 rounded border border-blue-200">
              Edit the text for <strong>{doc.name}</strong>. This will replace the file contents on GitHub and re-ingest vectors.
            </div>
            {loading ? (
              <div className="text-neutral-500 py-8 text-center">Loading file content...</div>
            ) : (
              <textarea
                value={textValue}
                onChange={(e) => setTextValue(e.target.value)}
                className="w-full h-64 p-3 border-2 border-neutral-300 rounded-lg font-mono text-sm text-neutral-800 bg-white focus:border-blue-500 focus:outline-none"
                placeholder="Enter your text here..."
              />
            )}
            <div className="text-xs text-neutral-600 bg-neutral-50 p-2 rounded">
              💡 Supported: .txt .md .json .csv
            </div>
          </>
        ) : (
          <>
            <div className="text-sm text-neutral-700 bg-yellow-50 p-3 rounded border border-yellow-200">
              Upload a new version of <strong>{doc.name}</strong>.
            </div>
            <input
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="w-full border-2 border-neutral-300 rounded-lg px-3 py-2 text-neutral-700 bg-white"
            />
            <div className="text-xs text-neutral-600 bg-neutral-50 p-2 rounded">
              📎 Supported: pdf, docx, txt, md, csv, json
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

// --- PREVIEW MODAL ---
function PreviewModal({ doc, isOpen, onClose, onDelete }) {
  const [preview, setPreview] = useState("Loading...");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isOpen || !doc) return;
    let mounted = true;
    setLoading(true);
    fetch(`http://127.0.0.1:8000/preview?filename=${encodeURIComponent(doc.name)}`)
      .then(res => res.json())
      .then(data => {
        if (!mounted) return;
        setPreview(data.content || data.message || "No preview available");
      })
      .catch(() => {
        if (mounted) setPreview("Failed to load preview");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, [isOpen, doc]);

  if (!doc) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={doc.name} size="large"
      footer={
        <div className="flex gap-3">
          <Button onClick={() => window.open(doc.download_url, "_blank")}>Download</Button>
          <Button variant="danger" onClick={() => onDelete(doc)}>Delete</Button>
          <Button variant="secondary" onClick={onClose}>Close</Button>
        </div>
      }>
      <div className="p-6">
        {loading ? (
          <div className="text-neutral-500">Loading preview...</div>
        ) : (
          <pre className="whitespace-pre-wrap text-sm text-neutral-800 bg-neutral-50 p-4 rounded-lg max-h-[60vh] overflow-auto border font-mono">{preview}</pre>
        )}
      </div>
    </Modal>
  );
}

// --- TABLE ROW ---
function KBRow({ doc, selected, onSelect, onPreview, onDelete, onEdit }) {
  return (
    <tr className="hover:bg-neutral-700/50 transition-colors">
      <td className="px-4 py-3">
        <input type="checkbox" checked={selected} onChange={(e) => onSelect(doc.name, e.target.checked)} className="w-4 h-4" />
      </td>
      <td className="px-4 py-3">
        <button onClick={() => onPreview(doc)} className="flex items-center gap-2 font-medium text-neutral-100 hover:text-blue-400">
          <FileIcon type={doc.type} />
          <span>{doc.name}</span>
        </button>
      </td>
      <td className="px-4 py-3 text-neutral-300 capitalize">{doc.type}</td>
      <td className="px-4 py-3 text-neutral-300">{formatBytes(doc.size)}</td>
      <td className="px-4 py-3"><StatusBadge status="embedded" /></td>
      <td className="px-4 py-3 text-neutral-300" title={formatDateTime(doc.updatedAt)}>{formatRelativeTime(doc.updatedAt)}</td>
      <td className="px-4 py-3 text-neutral-300">GitHub</td>
      <td className="px-4 py-3">
        <div className="flex gap-2">
          <button onClick={() => onEdit(doc)} className="p-1.5 rounded hover:bg-yellow-900/30 transition-all hover:scale-110" title="Edit">
            <PenSquare className="w-4 h-4 text-yellow-500" />
          </button>
          <button onClick={() => onPreview(doc)} className="p-1.5 rounded hover:bg-blue-900/30 transition-all hover:scale-110" title="Preview">
            <Eye className="w-4 h-4 text-blue-400" />
          </button>
          <button onClick={() => onDelete(doc)} className="p-1.5 rounded hover:bg-red-900/30 transition-all hover:scale-110" title="Delete">
            <Trash2 className="w-4 h-4 text-red-400" />
          </button>
        </div>
      </td>
    </tr>
  );
}

// --- MAIN PAGE ---
export default function KnowledgeBasePage() {
  const { addToast } = useApp();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebounce(searchTerm, 250);
  const [selectedMap, setSelectedMap] = useState({});
  const [previewDoc, setPreviewDoc] = useState(null);
  const [editDoc, setEditDoc] = useState(null);

  async function loadFiles() {
    try {
      setLoading(true);
      const res = await fetch("http://127.0.0.1:8000/list");
      const data = await res.json();
      const mapped = (data.files || []).map((f, i) => ({
        id: i + 1,
        name: f.name,
        type: detectType(f.name.split(".").pop()),
        size: f.size || 0,
        updatedAt: f.committed_at ? new Date(f.committed_at).getTime() : Date.now(),
        download_url: f.download_url || "#",
      }));
      setDocuments(mapped);
      setSelectedMap(prev => {
        const next = {};
        mapped.forEach(d => { if (prev[d.name]) next[d.name] = true; });
        return next;
      });
    } catch (e) {
      addToast("Failed to fetch documents", "error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadFiles(); }, []);

  const filteredDocs = useMemo(() => {
    if (!debouncedSearch) return documents;
    return documents.filter((doc) => doc.name.toLowerCase().includes(debouncedSearch.toLowerCase()));
  }, [debouncedSearch, documents]);

  function onSelect(filename, value) {
    setSelectedMap(prev => {
      const copy = { ...prev };
      if (value) copy[filename] = true;
      else delete copy[filename];
      return copy;
    });
  }

  function onSelectAllVisible(checked) {
    setSelectedMap(prev => {
      const copy = { ...prev };
      filteredDocs.forEach(d => {
        if (checked) copy[d.name] = true;
        else delete copy[d.name];
      });
      return copy;
    });
  }

  const selectedCount = Object.keys(selectedMap).length;
  const allVisibleSelected = filteredDocs.length > 0 && filteredDocs.every(d => selectedMap[d.name]);

  const handleDelete = async (doc) => {
    if (!confirm(`Delete ${doc.name}?`)) return;
    try {
      const res = await fetch(`http://127.0.0.1:8000/delete?filename=${encodeURIComponent(doc.name)}`, { method: "DELETE" });
      const data = await res.json();
      if (data.status === "success") {
        addToast(`Deleted ${doc.name}`, "success");
        await loadFiles();
      } else {
        addToast(data.message || "Delete failed", "error");
      }
    } catch {
      addToast("Server error", "error");
    }
  };

  async function handleBulkDelete() {
    if (selectedCount === 0) return;
    if (!confirm(`Delete ${selectedCount} files?`)) return;
    const names = Object.keys(selectedMap);
    for (const name of names) {
      await fetch(`http://127.0.0.1:8000/delete?filename=${encodeURIComponent(name)}`, { method: "DELETE" });
    }
    addToast(`Deleted ${names.length} files`, "success");
    await loadFiles();
  }

  async function handleSync() {
    setSyncing(true);
    try {
      await fetch("http://127.0.0.1:8000/sync");
      addToast("Synced", "success");
      await loadFiles();
    } catch {
      addToast("Sync failed", "error");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="space-y-4 p-6 bg-neutral-900 min-h-screen">
      <div className="flex items-center gap-3">
        <Input placeholder="Search documents..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
        <Button onClick={handleSync} disabled={syncing}>
          <RotateCw className={`w-4 h-4 mr-2 ${syncing ? "animate-spin" : ""}`} />
          Sync
        </Button>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-sm text-neutral-400 font-medium">Selected: {selectedCount}</span>
          <Button variant="danger" onClick={handleBulkDelete} disabled={selectedCount === 0}>Delete</Button>
        </div>
      </div>

      {!loading && filteredDocs.length === 0 && (
        <EmptyState title="No Documents" description="Upload files to your GitHub folder" />
      )}

      <div className="bg-neutral-800 rounded-lg shadow-lg overflow-x-auto border border-neutral-700">
        <table className="w-full">
          <thead className="bg-neutral-800 border-b border-neutral-700">
            <tr>
              <th className="px-4 py-3 w-12">
                <input type="checkbox" checked={allVisibleSelected} onChange={(e) => onSelectAllVisible(e.target.checked)} className="w-4 h-4" />
              </th>
              <th className="px-4 py-3 text-left font-semibold text-neutral-200 uppercase text-xs tracking-wider">Name</th>
              <th className="px-4 py-3 text-left font-semibold text-neutral-200 uppercase text-xs tracking-wider">Type</th>
              <th className="px-4 py-3 text-left font-semibold text-neutral-200 uppercase text-xs tracking-wider">Size</th>
              <th className="px-4 py-3 text-left font-semibold text-neutral-200 uppercase text-xs tracking-wider">Status</th>
              <th className="px-4 py-3 text-left font-semibold text-neutral-200 uppercase text-xs tracking-wider">Updated</th>
              <th className="px-4 py-3 text-left font-semibold text-neutral-200 uppercase text-xs tracking-wider">Source</th>
              <th className="px-4 py-3 text-left font-semibold text-neutral-200 uppercase text-xs tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-700 bg-neutral-800">
            {loading ? Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)
              : filteredDocs.map((doc) => (
                <KBRow
                  key={doc.id}
                  doc={doc}
                  selected={!!selectedMap[doc.name]}
                  onSelect={onSelect}
                  onPreview={setPreviewDoc}
                  onDelete={handleDelete}
                  onEdit={setEditDoc}
                />
              ))
            }
          </tbody>
        </table>
      </div>

      <PreviewModal doc={previewDoc} isOpen={!!previewDoc} onClose={() => setPreviewDoc(null)} onDelete={handleDelete} />
      <EditModal doc={editDoc} isOpen={!!editDoc} onClose={() => setEditDoc(null)} onUpdated={loadFiles} />
    </div>
  );
}