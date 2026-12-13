import React, { useState } from 'react';
import { BookmarkPlus, Download, Save, X, Check } from 'lucide-react';
import { suggestCodeName } from '../utils/storage';
import { LineArtAvatar } from './ProfileArt';

function SaveCodeModalBody({
  onClose,
  theme,
  isDarkMode,
  activeProfile,
  activeSavedEntry,
  currentCode,
  onSaveCode,
  onExportAsm,
}) {
  const initialName = activeSavedEntry
    ? activeSavedEntry.name
    : suggestCodeName(currentCode, activeProfile?.savedCodes?.length || 0);

  const [programName, setProgramName] = useState(initialName);
  const [errorText, setErrorText] = useState(null);

  const lineCount = currentCode ? currentCode.split('\n').length : 0;
  const previewLines = (currentCode || '')
    .split('\n')
    .filter((l) => l.trim())
    .slice(0, 3)
    .join('\n');

  const handleSave = (asNew = false) => {
    const trimmed = programName.trim();
    if (!trimmed) {
      setErrorText('Please enter a name for this code snippet.');
      return;
    }
    const result = onSaveCode({
      id: asNew ? null : activeSavedEntry?.id || null,
      name: trimmed,
      code: currentCode,
    });
    if (result && !result.ok) {
      setErrorText(result.error || 'Failed to save code in browser storage.');
      return;
    }
    onClose();
  };

  const handleSaveAndExport = () => {
    const trimmed = programName.trim() || initialName;
    const result = onSaveCode({
      id: activeSavedEntry?.id || null,
      name: trimmed,
      code: currentCode,
    });
    if (result && !result.ok) {
      setErrorText(result.error || 'Failed to save code in browser storage.');
      return;
    }
    onExportAsm(trimmed, currentCode);
    onClose();
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${theme.modalOverlay}`}
      onClick={onClose}
    >
      <div
        className={`${theme.card} border ${theme.border} w-full max-w-md rounded-2xl shadow-2xl overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-code-modal-title"
      >
        <div className={`px-5 py-4 border-b ${theme.border} ${theme.header} flex items-center justify-between gap-3`}>
          <div className="flex items-center gap-2 min-w-0">
            <BookmarkPlus className={`w-4 h-4 shrink-0 ${theme.accent}`} />
            <h2 id="save-code-modal-title" className={`text-sm sm:text-base font-bold truncate ${theme.highlightText || theme.text}`}>
              Save Code to Browser
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-lg border ${theme.border} ${theme.button} ${theme.textMuted} cursor-pointer`}
            aria-label="Close save dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSave(false);
          }}
          className="p-5 space-y-4"
        >
          <div className={`flex items-center gap-2.5 text-xs ${theme.textMuted}`}>
            <span className={`w-7 h-7 rounded-full overflow-hidden border ${theme.border} ${theme.header} p-0.5 flex items-center justify-center shrink-0`}>
              <LineArtAvatar
                styleId={activeProfile?.avatarStyleId}
                customAvatar={activeProfile?.avatar}
                alt={activeProfile?.name || 'User'}
                isDarkMode={isDarkMode}
              />
            </span>
            <span>
              Saving under <strong className={theme.highlightText || theme.text}>{activeProfile?.name}</strong>
            </span>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="save-program-name" className={`block text-xs font-bold ${theme.text}`}>
              Program Name
            </label>
            <input
              id="save-program-name"
              type="text"
              autoFocus
              maxLength={64}
              value={programName}
              onChange={(e) => {
                setProgramName(e.target.value);
                if (errorText) setErrorText(null);
              }}
              placeholder="e.g. UART Echo Test"
              className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.header} ${theme.highlightText || theme.text} text-sm outline-none focus:ring-2 focus:ring-amber-500/40`}
            />
          </div>

          <div className={`rounded-lg border ${theme.border} ${theme.consoleBg || theme.header} p-3 space-y-1`}>
            <div className={`flex items-center justify-between text-[10px] font-mono ${theme.textMuted}`}>
              <span>PREVIEW</span>
              <span>{lineCount} lines</span>
            </div>
            <pre className={`font-mono text-[11px] leading-snug overflow-hidden whitespace-pre-wrap break-all max-h-16 ${theme.text}`}>
              {previewLines || '; Empty file'}
            </pre>
          </div>

          {errorText && (
            <div className={`text-xs rounded-lg px-3 py-2 border ${theme.border} ${theme.statusWarn}`}>
              {errorText}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="submit"
              className={`flex-1 min-w-[130px] px-4 py-2.5 rounded-lg border ${theme.border} ${theme.select} font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer`}
            >
              <Check className="w-4 h-4" />
              {activeSavedEntry ? 'Update Saved' : 'Save to History'}
            </button>

            {activeSavedEntry && (
              <button
                type="button"
                onClick={() => handleSave(true)}
                className={`px-3.5 py-2.5 rounded-lg border ${theme.border} ${theme.header} ${theme.text} ${theme.button} font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer`}
              >
                <Save className="w-3.5 h-3.5" />
                Save as New
              </button>
            )}

            <button
              type="button"
              onClick={handleSaveAndExport}
              className={`w-full sm:w-auto px-3.5 py-2.5 rounded-lg border ${theme.border} ${theme.button} ${theme.textMuted} font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer`}
              title="Save in browser and download .asm file"
            >
              <Download className="w-3.5 h-3.5" />
              Save &amp; Export .asm
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function SaveCodeModal(props) {
  if (!props.isOpen) return null;
  return <SaveCodeModalBody {...props} />;
}
