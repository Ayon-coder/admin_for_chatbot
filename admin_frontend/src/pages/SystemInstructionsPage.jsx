import React, { useState, useEffect } from 'react';
import { Button } from '../components/UI/Button';
import { Select } from '../components/UI/FormControls';
import { Modal } from '../components/UI/Modal';
import { useApp } from '../context/AppContext';
import { systemInstructionHistory, systemInstructionTemplates } from '../data/mockData';
import { formatDateTime } from '../utils/helpers';

export default function SystemInstructionsPage() {
  const { addToast } = useApp();

  const [instructions, setInstructions] = useState('');
  const [originalInstructions, setOriginalInstructions] = useState('');
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState('');

  const charCount = instructions.length;
  const maxChars = 8000;
  const isDirty = instructions !== originalInstructions;

  // ===========================
  // LOAD FROM FIRESTORE BACKEND
  // ===========================
  useEffect(() => {
    const loadInstructions = async () => {
      try {
        const res = await fetch("http://localhost:8000/system-instructions/get");
        const data = await res.json();
        if (data.status === "success") {
          setInstructions(data.content);
          setOriginalInstructions(data.content);
        }
      } catch (err) {
        console.error("Failed to load system instructions");
      }
    };

    loadInstructions();
  }, []);


  // ===========================
  // SAVE TO FIRESTORE BACKEND
  // ===========================
  const handleSave = async () => {
    try {
      const res = await fetch(
        "http://localhost:8000/system-instructions/save?content=" + encodeURIComponent(instructions),
        { method: "POST" }
      );

      const data = await res.json();

      if (data.status === "success") {
        setOriginalInstructions(instructions);
        addToast("Saved system instructions", "success");
      } else {
        addToast("Save failed: " + data.message, "danger");
      }

    } catch (err) {
      addToast("Failed to save instructions", "danger");
      console.error(err);
    }
  };


  const handleTemplate = (templateId) => {
    const template = systemInstructionTemplates.find((t) => t.id === templateId);
    if (template) {
      setInstructions(template.content);
      setSelectedTemplate('');
      addToast(`Applied ${template.name} template`, 'info');
    }
  };

  const handleRollback = () => {
    setInstructions(originalInstructions);
    setShowHistoryModal(false);
    addToast('Rolled back to previous version', 'success');
  };


  return (
    <div className="max-w-5xl mx-auto space-y-6">

      <div className="bg-surface rounded-lg shadow-card p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-semibold">System Instructions</h2>
            <p className="text-sm text-neutral-500 mt-1">
              Last saved: {formatDateTime(new Date().toISOString())}
            </p>
          </div>

          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setShowHistoryModal(true)}>
              View History
            </Button>

            <Button onClick={handleSave} disabled={!isDirty}>
              Save {isDirty && <span className="ml-1 text-xs">•</span>}
            </Button>
          </div>
        </div>

        {/* Template Selector */}
        <Select
          label="Load Template"
          options={[
            { value: '', label: 'Select a template...' },
            ...systemInstructionTemplates.map(t => ({
              value: t.id,
              label: t.name,
              description: t.content.substring(0, 60) + '...'
            }))
          ]}
          value={selectedTemplate}
          onChange={handleTemplate}
        />

        {/* Editor */}
        <textarea
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          className="w-full min-h-[400px] px-4 py-3 border rounded-lg font-mono text-sm resize-y"
          placeholder="Enter system instructions..."
        />

        <div className="flex justify-between text-sm text-neutral-600 mt-2">
          <span>{charCount} / {maxChars}</span>
          {charCount > maxChars && <span className="text-danger">Too long</span>}
        </div>
      </div>


      {/* Preview */}
      <div className="bg-surface rounded-lg shadow-card p-6">
        <h3 className="text-lg font-semibold mb-3">Preview</h3>
        <div className="bg-neutral-50 border rounded-lg p-4">
          <p className="whitespace-pre-wrap text-sm text-neutral-700">
            {instructions || "No instructions yet..."}
          </p>
        </div>
      </div>

      {/* History Modal */}
      <Modal
        isOpen={showHistoryModal}
        onClose={() => setShowHistoryModal(false)}
        title="Instruction History"
        size="large"
      >
        <div className="space-y-4">
          {systemInstructionHistory.map((item) => (
            <div key={item.id} className="border rounded-lg p-4">
              <div className="flex justify-between mb-3">
                <div>
                  <div className="font-medium">{item.author}</div>
                  <div className="text-sm text-neutral-500">
                    {formatDateTime(item.timestamp)}
                  </div>
                </div>

                <Button variant="secondary" size="small" onClick={handleRollback}>
                  Rollback
                </Button>
              </div>

              <div className="bg-neutral-50 rounded p-3">
                <pre className="text-xs font-mono whitespace-pre-wrap">{item.diff}</pre>
              </div>
            </div>
          ))}
        </div>
      </Modal>

    </div>
  );
}
