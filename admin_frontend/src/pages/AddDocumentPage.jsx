import React, { useState, useRef } from 'react';
import { Button } from '../components/UI/Button';
import { Input } from '../components/UI/Input';
import { Select } from '../components/UI/FormControls';
import { Modal } from '../components/UI/Modal';
import { useApp } from '../context/AppContext';
import { validateFile, formatBytes } from '../utils/helpers';

export default function AddDocumentPage() {
  const { addToast } = useApp();
  const [selectedFile, setSelectedFile] = useState(null);
  const [metadata, setMetadata] = useState({
    title: '',
    source: 'upload',
    tags: []
  });
  const [dragActive, setDragActive] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewContent, setPreviewContent] = useState("");
  const [error, setError] = useState('');

  const fileInputRef = useRef(null);

  // Drag Handlers
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  };

  // Select File
  const handleFileSelect = (file) => {
    const validation = validateFile(file);
    if (!validation.valid) {
      setError(validation.error);
      addToast(validation.error, 'error');
      return;
    }

    setError('');
    setSelectedFile(file);
    setMetadata((prev) => ({ ...prev, title: file.name }));
    addToast(`Selected ${file.name}`, 'success');
  };

  // 🔥 Extract & Preview BEFORE UPLOAD
  const handleExtractPreview = async () => {
    if (!selectedFile) return;

    const formData = new FormData();
    formData.append("file", selectedFile);

    try {
      const res = await fetch("http://127.0.0.1:8000/preview-local", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (data.status === "success") {
        setPreviewContent(data.content);
        setShowPreviewModal(true);
      } else {
        addToast(data.message, "error");
      }
    } catch (error) {
      addToast("Preview failed: Server error", "error");
    }
  };

  // Upload file → GitHub + Firestore
  const handleSubmit = async () => {
    if (!selectedFile) return;

    const formData = new FormData();
    formData.append("file", selectedFile);

    try {
      const res = await fetch("http://127.0.0.1:8000/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (data.status === "success") {
        addToast("Uploaded to GitHub & Firestore successfully!", "success");
      } else {
        addToast(`Upload failed: ${data.message}`, "error");
      }
    } catch (error) {
      console.error(error);
      addToast("Server error: Unable to upload", "error");
    }

    setSelectedFile(null);
    setMetadata({ title: '', source: 'upload', tags: [] });
    setShowPreviewModal(false);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-surface rounded-lg shadow-card p-6">
        <h2 className="text-xl font-semibold mb-4">Upload Document</h2>

        {/* File Upload Box */}
        <div
          className={`relative border-2 border-dashed rounded-lg p-12 text-center transition-colors ${
            dragActive
              ? 'border-primary-500 bg-primary-50'
              : error
              ? 'border-danger bg-red-50'
              : 'border-neutral-300 hover:border-neutral-400'
          }`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => {
            if (!selectedFile && fileInputRef.current) {
              fileInputRef.current.click();
            }
          }}
        >
          {selectedFile ? (
            <div className="space-y-4">
              <div className="flex items-center justify-center gap-3">
                <svg className="w-12 h-12 text-primary-600" fill="none" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586l5.414 5.414V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div>
                <p className="font-medium text-lg">{selectedFile.name}</p>
                <p className="text-sm text-neutral-500">{formatBytes(selectedFile.size)}</p>
              </div>
              <Button variant="ghost" size="small" onClick={() => setSelectedFile(null)}>
                Remove File
              </Button>
            </div>
          ) : (
            <>
              <svg className="w-12 h-12 mx-auto mb-4 text-neutral-400" fill="none" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3-3 3m3-3v12" />
              </svg>
              <p className="text-lg font-medium mb-2">Drag and drop, or click to browse</p>
              <p className="text-sm text-neutral-500 mb-4">PDF, PNG, JPG, TXT, DOCX, XLSX</p>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.txt,.docx,.xlsx"
                onChange={(e) => e.target.files[0] && handleFileSelect(e.target.files[0])}
                className="hidden"
              />

              <Button variant="secondary" as="span">
                Browse Files
              </Button>
            </>
          )}
        </div>

        {error && (
          <div className="mt-3 text-sm text-danger">
            {error}
          </div>
        )}

        {/* Metadata */}
        {selectedFile && (
          <div className="mt-6 space-y-4">
            <Input
              label="Title"
              value={metadata.title}
              onChange={(e) => setMetadata({ ...metadata, title: e.target.value })}
            />

            <Select
              label="Source"
              options={[
                { value: 'upload', label: 'Upload' },
                { value: 'repo', label: 'Repository' }
              ]}
              value={metadata.source}
              onChange={(value) => setMetadata({ ...metadata, source: value })}
            />

            <Input
              label="Tags"
              placeholder="comma separated tags"
            />
          </div>
        )}

        {/* Actions */}
        {selectedFile && (
          <div className="mt-6 flex gap-3">
            <Button onClick={handleExtractPreview}>Extract & Preview</Button>
            <Button variant="secondary" onClick={() => setSelectedFile(null)}>Cancel</Button>
          </div>
        )}
      </div>

      {/* Preview Modal */}
      <Modal
        isOpen={showPreviewModal}
        onClose={() => setShowPreviewModal(false)}
        title="Extract Preview"
        size="large"
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowPreviewModal(false)}>Cancel</Button>
            <Button onClick={handleSubmit}>Confirm & Upload</Button>
          </>
        }
      >
        <div className="whitespace-pre-wrap text-sm">
          {previewContent}
        </div>
      </Modal>
    </div>
  );
}