import React, { useState } from 'react';
import { Button } from '../components/UI/Button';
import { Toggle, Slider, Select } from '../components/UI/FormControls';
import { useApp } from '../context/AppContext';

export default function BotSettingsPage() {
  const { addToast } = useApp();
  const [settings, setSettings] = useState({
    formality: 50,
    verbosity: 50,
    strictness: 50,
    modalities: {
      text: true,
      code: false,
      images: false
    },
    executeCode: false,
    model: 'gpt-4',
    temperature: 0.7,
    maxTokens: 2048
  });

  const [originalSettings, setOriginalSettings] = useState(settings);
  const isDirty = JSON.stringify(settings) !== JSON.stringify(originalSettings);

  const handleSave = () => {
    setOriginalSettings(settings);
    addToast('Bot settings saved successfully', 'success');
  };

  const handleReset = () => {
    setSettings(originalSettings);
    addToast('Settings reset to last saved state', 'info');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Unsaved Changes Banner */}
      {isDirty && (
        <div className="bg-warning-50 border border-warning-200 rounded-lg px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-warning-800">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span className="font-medium">You have unsaved changes</span>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="small" onClick={handleReset}>
              Discard
            </Button>
            <Button size="small" onClick={handleSave}>
              Save Changes
            </Button>
          </div>
        </div>
      )}

      {/* Tone Settings */}
      <div className="glass bg-white/70 dark:bg-neutral-900/70 backdrop-blur-md rounded-2xl shadow-glass p-6 border border-neutral-200/50 dark:border-neutral-800/50">
        <h2 className="text-xl font-bold gradient-text mb-6">Tone</h2>
        <div className="space-y-8">
          <Slider
            label="Formality"
            value={settings.formality}
            onChange={(value) => setSettings({ ...settings, formality: value })}
            min={0}
            max={100}
            markers={['Casual', 'Neutral', 'Formal']}
          />
          <Slider
            label="Verbosity"
            value={settings.verbosity}
            onChange={(value) => setSettings({ ...settings, verbosity: value })}
            min={0}
            max={100}
            markers={['Concise', 'Balanced', 'Detailed']}
          />
          <Slider
            label="Strictness"
            value={settings.strictness}
            onChange={(value) => setSettings({ ...settings, strictness: value })}
            min={0}
            max={100}
            markers={['Flexible', 'Moderate', 'Strict']}
          />
        </div>
      </div>

      {/* Modalities */}
      <div className="glass bg-white/70 dark:bg-neutral-900/70 backdrop-blur-md rounded-2xl shadow-glass p-6 border border-neutral-200/50 dark:border-neutral-800/50">
        <h2 className="text-xl font-bold gradient-text mb-6">Modalities</h2>
        <div className="space-y-4">
          <div className="flex items-center justify-between p-4 border border-neutral-200/50 dark:border-neutral-700/50 rounded-xl bg-white/50 dark:bg-neutral-800/50">
            <div>
              <div className="font-semibold text-neutral-900 dark:text-neutral-100">Text</div>
              <div className="text-sm text-neutral-500 dark:text-neutral-400">Enable text-based responses</div>
            </div>
            <Toggle
              checked={settings.modalities.text}
              onChange={(checked) =>
                setSettings({
                  ...settings,
                  modalities: { ...settings.modalities, text: checked }
                })
              }
            />
          </div>

          <div className="flex items-center justify-between p-4 border border-neutral-200/50 dark:border-neutral-700/50 rounded-xl bg-white/50 dark:bg-neutral-800/50">
            <div>
              <div className="font-semibold text-neutral-900 dark:text-neutral-100">Code</div>
              <div className="text-sm text-neutral-500 dark:text-neutral-400">Allow code snippets in responses</div>
            </div>
            <Toggle
              checked={settings.modalities.code}
              onChange={(checked) =>
                setSettings({
                  ...settings,
                  modalities: { ...settings.modalities, code: checked }
                })
              }
            />
          </div>

          {settings.modalities.code && (
            <div className="ml-8 flex items-center justify-between p-4 border border-neutral-200/50 dark:border-neutral-700/50 rounded-xl bg-neutral-100/70 dark:bg-neutral-800/30">
              <div>
                <div className="font-semibold text-neutral-900 dark:text-neutral-100">Execute Code Snippets</div>
                <div className="text-sm text-neutral-500 dark:text-neutral-400">Allow code execution (disabled in MVP)</div>
              </div>
              <Toggle
                checked={settings.executeCode}
                onChange={(checked) => setSettings({ ...settings, executeCode: checked })}
                disabled={true}
              />
            </div>
          )}

          <div className="flex items-center justify-between p-4 border border-neutral-200/50 dark:border-neutral-700/50 rounded-xl bg-white/50 dark:bg-neutral-800/50">
            <div>
              <div className="font-semibold text-neutral-900 dark:text-neutral-100">Images</div>
              <div className="text-sm text-neutral-500 dark:text-neutral-400">Enable image understanding</div>
            </div>
            <Toggle
              checked={settings.modalities.images}
              onChange={(checked) =>
                setSettings({
                  ...settings,
                  modalities: { ...settings.modalities, images: checked }
                })
              }
            />
          </div>
        </div>
      </div>

      {/* Model Configuration */}
      <div className="glass bg-white/70 dark:bg-neutral-900/70 backdrop-blur-md rounded-2xl shadow-glass p-6 border border-neutral-200/50 dark:border-neutral-800/50">
        <h2 className="text-xl font-bold gradient-text mb-6">Model Configuration</h2>
        <div className="space-y-8">
          <Select
            label="Model"
            options={[
              {
                value: 'gpt-4',
                label: 'GPT-4',
                description: 'Most capable model, best for complex tasks'
              },
              {
                value: 'gpt-4-turbo',
                label: 'GPT-4 Turbo',
                description: 'Faster responses with extended context'
              },
              {
                value: 'gpt-3.5-turbo',
                label: 'GPT-3.5 Turbo',
                description: 'Fast and efficient for simple tasks'
              }
            ]}
            value={settings.model}
            onChange={(value) => setSettings({ ...settings, model: value })}
          />

          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-2">
              Temperature: {settings.temperature}
            </label>
            <input
              type="range"
              min="0"
              max="1.2"
              step="0.05"
              value={settings.temperature}
              onChange={(e) =>
                setSettings({ ...settings, temperature: parseFloat(e.target.value) })
              }
              className="w-full h-2 bg-neutral-200 rounded-lg appearance-none cursor-pointer"
            />
            <div className="flex justify-between text-xs text-neutral-500 mt-1">
              <span>Deterministic</span>
              <span>Creative</span>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-2">
              Max Tokens
            </label>
            <input
              type="number"
              min="256"
              max="8192"
              step="256"
              value={settings.maxTokens}
              onChange={(e) =>
                setSettings({ ...settings, maxTokens: parseInt(e.target.value) })
              }
              className="w-full px-3 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <p className="text-xs text-neutral-500 mt-1">
              Maximum length of generated responses (256 - 8192)
            </p>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={handleReset} disabled={!isDirty}>
          Reset
        </Button>
        <Button onClick={handleSave} disabled={!isDirty}>
          Save All Settings
        </Button>
      </div>
    </div>
  );
}
