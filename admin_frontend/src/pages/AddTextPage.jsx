import React, { useState, useEffect, useRef } from 'react';
import { Button } from '../components/UI/Button';
import { Modal } from '../components/UI/Modal';
import { useApp } from '../context/AppContext';

export default function AddTextPage() {
  const { addToast } = useApp();
  const [text, setText] = useState('');
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [error, setError] = useState('');
  const [suggestedName, setSuggestedName] = useState('');
  const [filename, setFilename] = useState('');
  const [isSuggesting, setIsSuggesting] = useState(false);

  const typingTimer = useRef(null);
  const DEBOUNCE_MS = 1000;

  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
  const charCount = text.length;
  const estimatedChunks = Math.max(1, Math.ceil(charCount / 500));

  // Debounced suggestion when typing
  useEffect(() => {
    if (typingTimer.current) clearTimeout(typingTimer.current);

    if (!text || text.trim().length < 30) {
      setSuggestedName('');
      return;
    }

    typingTimer.current = setTimeout(async () => {
      await suggestFilename(text);
    }, DEBOUNCE_MS);

    return () => {
      if (typingTimer.current) clearTimeout(typingTimer.current);
    };
  }, [text]);

  // Backend filename suggestion
  const suggestFilename = async (content) => {
    setIsSuggesting(true);
    try {
      const res = await fetch('http://localhost:8000/text-files/suggest-name', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });

      const data = await res.json();
      if (data.status === 'success' && data.filename) {
        setSuggestedName(data.filename);
        if (!filename || filename.trim() === '') setFilename(data.filename);
      } else {
        const fallback = localSanitizeFilename(content);
        setSuggestedName(fallback);
        if (!filename) setFilename(fallback);
      }
    } catch (err) {
      const fallback = localSanitizeFilename(content);
      setSuggestedName(fallback);
      if (!filename) setFilename(fallback);
    }
    setIsSuggesting(false);
  };

  // Fallback name cleaning
  const localSanitizeFilename = (content) => {
    const first = content.trim().split(/\s+/).slice(0, 6).join(' ');
    const s = first.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    return (s || 'untitled').slice(0, 60) + '.txt';
  };

  const handleCleanPreview = () => {
    if (charCount < 30) {
      setError('Text must be at least 30 characters long');
      return addToast('Text too short. Minimum 30 characters required.', 'error');
    }
    setError('');
    setShowPreviewModal(true);
  };

  // Submit new text file
  const handleSubmit = async () => {
    if (!filename || filename.trim() === '') {
      return addToast('Please provide a filename', 'error');
    }

    let finalName = filename.trim();
    if (!finalName.toLowerCase().endsWith('.txt')) finalName += '.txt';

    try {
      const res = await fetch('http://localhost:8000/text-files/create-or-update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: finalName, content: text }),
      });

      const data = await res.json();

      if (data.status === 'success') {
        addToast('Uploaded successfully', 'success');
        setShowPreviewModal(false);
      } else {
        addToast(data.message || 'Upload failed', 'error');
      }
    } catch (err) {
      addToast('Upload failed', 'error');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-surface rounded-lg shadow-card p-6">
        <h2 className="text-xl font-semibold mb-4">Create Text Document</h2>

        <div className="space-y-4">

          {/* Filename */}
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-2">
              Filename
            </label>
            <div className="flex gap-2">
              <input
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
                placeholder="auto_suggested_name.txt"
                className="flex-1 px-3 py-2 border border-neutral-300 rounded-lg"
              />
              <button
                className="px-3 py-2 border rounded bg-neutral-50"
                onClick={() => suggestFilename(text)}
                disabled={isSuggesting || text.trim().length < 30}
              >
                {isSuggesting ? 'Suggesting...' : 'Suggest'}
              </button>
            </div>
            {suggestedName && (
              <div className="text-sm text-neutral-500 mt-1">
                Suggested: <span className="font-medium">{suggestedName}</span>
              </div>
            )}
          </div>

          {/* Text Editor */}
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-2">
              Text Content
            </label>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Type or paste your text here..."
              className="w-full min-h-[400px] px-4 py-3 border border-neutral-200 rounded-lg font-mono text-sm"
            />
          </div>

          {/* Stats */}
          <div className="flex items-center justify-between text-sm text-neutral-600">
            <div className="flex gap-4">
              <span>{wordCount} words</span>
              <span>{charCount} chars</span>
              <span>~{estimatedChunks} chunks</span>
            </div>
            {charCount > 0 && charCount < 30 && (
              <span className="text-warning">Min 30 chars required</span>
            )}
          </div>

          {/* Buttons */}
          <div className="flex gap-3">
            <Button onClick={handleCleanPreview} disabled={charCount < 30}>
              Clean & Preview
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setText('');
                setFilename('');
                setSuggestedName('');
              }}
            >
              Clear
            </Button>
          </div>
        </div>
      </div>

      {/* Preview Modal */}
      <Modal
        isOpen={showPreviewModal}
        onClose={() => setShowPreviewModal(false)}
        title="Text Preview"
        size="large"
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowPreviewModal(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit}>
              Upload to GitHub + Firestore
            </Button>
          </>
        }
      >

        {/* Preview content */}
        <div className="space-y-4">
          <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-4">
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div><span className="text-neutral-600">Length:</span> <b>{charCount}</b></div>
              <div><span className="text-neutral-600">Chunks:</span> <b>{estimatedChunks}</b></div>
            </div>
          </div>

          {/* Chunk Preview */}
          <div>
            <h3 className="font-semibold mb-3">Chunks</h3>
            <div className="space-y-3 max-h-[400px] overflow-y-auto">
              {Array.from({ length: estimatedChunks }, (_, i) => i + 1).map(chunk => {
                const start = (chunk - 1) * 500;
                const end = chunk * 500;
                const chunkText = text.slice(start, end);

                return (
                  <div key={chunk} className="bg-neutral-50 border border-neutral-200 rounded-lg p-4">
                    <div className="flex justify-between text-xs text-neutral-500 mb-2">
                      <b>Chunk {chunk}</b> ({chunkText.length} chars)
                    </div>
                    <pre className="text-sm whitespace-pre-wrap font-mono">
                      {chunkText}
                    </pre>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
