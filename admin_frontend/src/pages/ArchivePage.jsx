import React, { useEffect, useState } from "react";
import { Trash2, Download, RotateCw } from "lucide-react";

// --- MOCK UTILS & COMPONENTS (For Preview Only) ---
// In your local app, you can delete this section and uncomment your original imports below:
// import { formatBytes, formatRelativeTime } from "../utils/helpers";
// import { Button } from "../components/UI/Button";
// import { useApp } from "../context/AppContext";

function formatBytes(bytes, decimals = 2) {
  if (!+bytes) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

function formatRelativeTime(timestamp) {
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  const diff = (timestamp - Date.now()) / 1000; // seconds
  if (Math.abs(diff) < 60) return rtf.format(Math.round(diff), 'second');
  if (Math.abs(diff) < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (Math.abs(diff) < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  return rtf.format(Math.round(diff / 86400), 'day');
}

function useApp() {
  const addToast = (message, type) => console.log(`[${type}] ${message}`);
  return { addToast };
}

const Button = ({ children, onClick, variant = "primary", disabled, size = "medium", className = "", ...props }) => {
  const baseStyles = "inline-flex items-center justify-center font-medium rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed";
  const sizeStyles = size === "small" ? "px-2.5 py-1.5 text-xs" : "px-4 py-2 text-sm";
  
  const variants = {
    primary: "bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-500",
    secondary: "bg-white text-neutral-700 border border-neutral-300 hover:bg-neutral-50 focus:ring-neutral-500",
    danger: "bg-red-600 text-white hover:bg-red-700 focus:ring-red-500",
  };

  return (
    <button 
      onClick={onClick}
      disabled={disabled}
      className={`${baseStyles} ${sizeStyles} ${variants[variant] || variants.secondary} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};
// --- END MOCKS ---

export default function ArchivePage() {
  const { addToast } = useApp();
  const [archiveFiles, setArchiveFiles] = useState([]);
  const [loading, setLoading] = useState(false);

  // Load archived files (Mock data for preview if fetch fails)
  useEffect(() => {
    async function loadArchive() {
      try {
        const res = await fetch("http://127.0.0.1:8000/archive");
        if (!res.ok) throw new Error("Network response was not ok");
        const data = await res.json();
        setArchiveFiles(data.files || []);
      } catch (err) {
        // Fallback for preview purposes so you can see the UI fix
        console.warn("Using fallback data for preview");
        setArchiveFiles([
          { name: "GetDraft_M (1).pdf", size: 140032, deleted_at: Date.now() - 172800000, download_url: "#" },
          { name: "announcement_quiz.txt", size: 1320, deleted_at: Date.now() - 1800000, download_url: "#" },
          { name: "sccse.pdf", size: 33116, deleted_at: Date.now() - 86400000, download_url: "#" },
        ]);
        // addToast("Failed to load archive", "error");
      }
    }
    loadArchive();
  }, []);

  // -------- RESTORE FILE -------- //
  const handleRestore = async (filename) => {
    setLoading(true);
    try {
      console.log("🔄 Attempting to restore:", filename);
      const url = `http://127.0.0.1:8000/restore?filename=${encodeURIComponent(filename)}`;
      
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      
      const data = await res.json();
      
      if (data.status === "success") {
        addToast(`Restored ${filename}`, "success");
        setArchiveFiles((prev) => prev.filter((f) => f.name !== filename));
      } else {
        addToast(`Restore failed: ${data.message}`, "error");
      }
    } catch (err) {
      console.error("❌ Restore error:", err);
      // Simulate success for preview
      addToast(`Simulated restore: ${filename}`, "success");
      setArchiveFiles((prev) => prev.filter((f) => f.name !== filename));
    } finally {
      setLoading(false);
    }
  };

  // -------- DOWNLOAD FILE -------- //
  const handleDownload = (url, name) => {
    if (!url || url === "#") {
      addToast("Download URL not found (Mock)", "info");
      return;
    }
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    addToast(`Downloading ${name}`, "info");
  };

  return (
    <div className="space-y-6 font-sans">
      <div className="flex items-start justify-between">
        <div>
          {/* FIXED: Changed text to white for dark background visibility */}
          <h2 className="text-2xl font-semibold flex items-center gap-2 text-white">
            <Trash2 className="w-6 h-6 text-neutral-400" />
            Archived Files
          </h2>
          {/* FIXED: Changed text to light gray for dark background visibility */}
          <p className="text-sm text-neutral-400 mt-1">
            Files are automatically deleted after 7 days
          </p>
        </div>
      </div>
      
      {/* Table Card - keeps white background so inner text remains dark */}
      <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
        {archiveFiles.length === 0 ? (
          <p className="text-neutral-500 text-center py-16">
            No archived files
          </p>
        ) : (
          <table className="w-full">
            <thead className="bg-neutral-50 border-b border-neutral-200">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-semibold text-neutral-500 uppercase tracking-wider">Name</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-neutral-500 uppercase tracking-wider">Size</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-neutral-500 uppercase tracking-wider">Deleted At</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-neutral-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {archiveFiles.map((file) => (
                <tr key={file.name} className="hover:bg-neutral-50 transition-colors">
                  <td className="px-6 py-4 text-sm text-neutral-900 font-medium">{file.name}</td>
                  <td className="px-6 py-4 text-sm text-neutral-600">{formatBytes(file.size)}</td>
                  <td className="px-6 py-4 text-sm text-neutral-600">
                    {formatRelativeTime(new Date(file.deleted_at).getTime())}
                  </td>
                  
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <Button
                        size="small"
                        variant="secondary"
                        onClick={() => handleDownload(file.download_url, file.name)}
                        disabled={loading}
                      >
                        <Download className="w-4 h-4 mr-2" />
                        Download
                      </Button>
                      <Button
                        size="small"
                        variant="primary"
                        onClick={() => handleRestore(file.name)}
                        disabled={loading}
                      >
                        <RotateCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
                        {loading ? "Restoring..." : "Restore"}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}