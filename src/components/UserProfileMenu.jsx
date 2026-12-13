import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Code2,
  Download,
  Edit3,
  FolderOpen,
  History,
  Palette,
  Plus,
  Search,
  Sparkles,
  Trash2,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { CREATIVE_PERSONAS, getPersonaById } from '../data/profileStyles';
import { resizeAvatarFile } from '../utils/storage';
import { LineArtAvatar, ProfileBackgroundPattern } from './ProfileArt';

function formatSavedTime(ts) {
  try {
    return new Date(ts).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function ProfileHistoryModal({
  onClose,
  theme,
  isDarkMode,
  store,
  activeProfile,
  activeSavedId,
  currentCode,
  onUpdateProfile,
  onAddProfile,
  onSwitchProfile,
  onDeleteProfile,
  onLoadCodeEntry,
  onDeleteCodeEntries,
  onClearCodeHistory,
  onClearAllLocalData,
  onExportCodeEntry,
  onExportMultipleEntries,
  onOpenSaveModal,
}) {
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(activeProfile.name);
  const [showCustomize, setShowCustomize] = useState(false);
  const [showNewProfile, setShowNewProfile] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearBrowserStage, setClearBrowserStage] = useState(0);
  const [statusNotice, setStatusNotice] = useState(null);
  const fileInputRef = useRef(null);

  const savedCodes = activeProfile.savedCodes || [];
  const activePattern = getPersonaById(activeProfile.bgPatternId || activeProfile.avatarStyleId);

  const q = searchQuery.trim().toLowerCase();
  const filteredCodes = q
    ? savedCodes.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.code.toLowerCase().includes(q)
      )
    : savedCodes;

  const validSelectedIds = selectedIds.filter((id) =>
    savedCodes.some((item) => item.id === id)
  );
  const allFilteredSelected =
    filteredCodes.length > 0 &&
    filteredCodes.every((item) => validSelectedIds.includes(item.id));

  const handleToggleSelectAll = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredCodes.map((i) => i.id));
      setSelectedIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      const merged = new Set([...validSelectedIds, ...filteredCodes.map((i) => i.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const handleToggleItem = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSaveName = () => {
    const clean = nameDraft.trim();
    if (!clean) {
      setNameDraft(activeProfile.name);
      setEditingName(false);
      return;
    }
    const res = onUpdateProfile(activeProfile.id, { name: clean, hasNamedProfile: true });
    if (res && !res.ok) {
      setStatusNotice({ type: 'warn', text: res.error });
    } else {
      setEditingName(false);
    }
  };

  const handleAvatarUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeAvatarFile(file, 192);
      const res = onUpdateProfile(activeProfile.id, { avatar: dataUrl });
      if (res && !res.ok) {
        setStatusNotice({ type: 'warn', text: res.error });
      } else {
        setStatusNotice({ type: 'ok', text: 'Custom photo updated.' });
      }
    } catch (err) {
      setStatusNotice({
        type: 'warn',
        text: err?.message || 'Failed to update profile picture.',
      });
    }
  };

  const handleCreateProfile = (e) => {
    e.preventDefault();
    const clean = newProfileName.trim();
    const res = onAddProfile(clean);
    if (res && !res.ok) {
      setStatusNotice({ type: 'warn', text: res.error });
      return;
    }
    setNewProfileName('');
    setShowNewProfile(false);
    setSelectedIds([]);
    setConfirmClearAll(false);
    setClearBrowserStage(0);
    setStatusNotice({
      type: 'ok',
      text: clean ? `Switched to "${clean}".` : 'Created new personal workspace account.',
    });
  };

  const handleExportSelected = () => {
    const chosen = savedCodes.filter((item) => validSelectedIds.includes(item.id));
    if (chosen.length === 0) return;
    onExportMultipleEntries(chosen);
    setStatusNotice({
      type: 'ok',
      text: `Exported ${chosen.length} .asm ${chosen.length === 1 ? 'file' : 'files'}.`,
    });
  };

  const handleExportAll = () => {
    if (savedCodes.length === 0) return;
    onExportMultipleEntries(savedCodes);
    setStatusNotice({
      type: 'ok',
      text: `Exported all ${savedCodes.length} .asm ${savedCodes.length === 1 ? 'file' : 'files'}.`,
    });
  };

  const handleDeleteSelected = () => {
    if (validSelectedIds.length === 0) return;
    const count = validSelectedIds.length;
    onDeleteCodeEntries(activeProfile.id, validSelectedIds);
    setSelectedIds([]);
    setStatusNotice({
      type: 'ok',
      text: `Removed ${count} saved ${count === 1 ? 'code' : 'codes'}.`,
    });
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 ${theme.modalOverlay}`}
      onClick={onClose}
    >
      <div
        className={`${theme.card} border ${theme.border} w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl shadow-2xl overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-profile-modal-title"
      >
        {/* Top Modal Bar */}
        <div className={`px-4 sm:px-5 py-3.5 border-b ${theme.border} ${theme.header} flex items-center justify-between gap-3 shrink-0`}>
          <div className="flex items-center gap-2 min-w-0">
            <User className={`w-4 h-4 shrink-0 ${theme.accent}`} />
            <h2 id="user-profile-modal-title" className={`text-sm sm:text-base font-bold truncate ${theme.highlightText || theme.text}`}>
              Account &amp; Saved Codes
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-lg border ${theme.border} ${theme.button} ${theme.textMuted} cursor-pointer`}
            aria-label="Close account modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Modal Content */}
        <div className="flex-1 overflow-y-auto flex flex-col min-h-0">
          {/* Personalized Account Section with Signature Faint Line-Art Background */}
          <div className={`relative overflow-hidden p-4 sm:p-5 border-b ${theme.border} space-y-3.5 shrink-0`}>
            <ProfileBackgroundPattern
              patternId={activeProfile.bgPatternId || activeProfile.avatarStyleId}
              theme={theme}
              isDarkMode={isDarkMode}
            />

            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className={`w-16 h-16 rounded-full overflow-hidden border-2 ${theme.border} ${theme.card} ${
                      activeProfile.avatar ? '' : 'p-1'
                    } flex items-center justify-center shadow-sm cursor-pointer group`}
                    title="Upload custom profile picture or choose line art below"
                  >
                    <LineArtAvatar
                      styleId={activeProfile.avatarStyleId}
                      customAvatar={activeProfile.avatar}
                      alt={activeProfile.name}
                      isDarkMode={isDarkMode}
                      className="w-full h-full"
                    />
                    <span className="absolute inset-0 rounded-full bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                      <Camera className="w-5 h-5" />
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className={`absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full border ${theme.border} ${theme.card} ${theme.accent} flex items-center justify-center shadow cursor-pointer`}
                    title="Upload photo"
                    aria-label="Upload custom profile photo"
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  {editingName ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSaveName();
                      }}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        type="text"
                        autoFocus
                        maxLength={40}
                        value={nameDraft}
                        onChange={(e) => setNameDraft(e.target.value)}
                        className={`px-2.5 py-1 rounded border ${theme.border} ${theme.card} ${theme.highlightText || theme.text} text-sm font-bold w-44 sm:w-52 outline-none`}
                      />
                      <button
                        type="submit"
                        className={`p-1.5 rounded border ${theme.border} ${theme.select} cursor-pointer`}
                        title="Save name"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNameDraft(activeProfile.name);
                          setEditingName(false);
                        }}
                        className={`p-1.5 rounded border ${theme.border} ${theme.card} ${theme.button} ${theme.textMuted} cursor-pointer`}
                        title="Cancel"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-base font-bold truncate ${theme.highlightText || theme.text}`}>
                        {activeProfile.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setNameDraft(activeProfile.name);
                          setEditingName(true);
                        }}
                        className={`p-1 rounded ${theme.button} ${theme.textMuted} cursor-pointer`}
                        title="Rename account"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {activeProfile.avatar && (
                        <button
                          type="button"
                          onClick={() => onUpdateProfile(activeProfile.id, { avatar: null })}
                          className={`text-[11px] px-2 py-0.5 rounded border ${theme.border} ${theme.card} ${theme.button} ${theme.textMuted} cursor-pointer`}
                        >
                          Use Line Art
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={theme.textMuted}>
                      {savedCodes.length} saved {savedCodes.length === 1 ? 'program' : 'programs'}
                    </span>
                    <span className={theme.textMuted}>·</span>
                    <button
                      type="button"
                      onClick={() => setShowCustomize((v) => !v)}
                      className={`inline-flex items-center gap-1 font-semibold ${theme.accent} hover:underline cursor-pointer`}
                    >
                      <Palette className="w-3 h-3" />
                      {showCustomize ? 'Hide Art & Pattern' : `Style: ${activePattern.label}`}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSaveModal();
                  }}
                  className={`px-3 py-1.5 rounded-lg border ${theme.border} ${theme.select} text-xs font-bold flex items-center gap-1.5 cursor-pointer`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Save Current
                </button>
                <button
                  type="button"
                  onClick={() => onExportCodeEntry(activeProfile.name, currentCode)}
                  className={`px-3 py-1.5 rounded-lg border ${theme.border} ${theme.card} ${theme.text} ${theme.button} text-xs font-bold flex items-center gap-1.5 cursor-pointer`}
                  title="Download current editor code as .asm"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export .asm
                </button>
              </div>
            </div>

            {/* Line-Art Avatar & Faint Background Pattern Customization */}
            {showCustomize && (
              <div className={`relative z-10 rounded-xl border ${theme.border} ${theme.card}/90 backdrop-blur-xs p-3.5 space-y-3`}>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${theme.textMuted}`}>
                      <Sparkles className="w-3 h-3" /> Line-Art PFP Styles
                    </span>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className={`text-[11px] font-semibold ${theme.accent} hover:underline cursor-pointer`}
                    >
                      Upload Photo instead
                    </button>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                    {CREATIVE_PERSONAS.map((item) => {
                      const isSelected = !activeProfile.avatar && activeProfile.avatarStyleId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onUpdateProfile(activeProfile.id, {
                              avatar: null,
                              avatarStyleId: item.id,
                            });
                            setStatusNotice({ type: 'ok', text: `Avatar set to ${item.label}.` });
                          }}
                          title={`${item.defaultName} · ${item.label}`}
                          className={`flex flex-col items-center gap-1 p-1.5 rounded-lg border transition-all cursor-pointer ${
                            isSelected
                              ? `border-amber-400 ${theme.select}`
                              : `${theme.border} ${theme.header} ${theme.button}`
                          }`}
                        >
                          <span className="w-8 h-8 rounded-full overflow-hidden">
                            <LineArtAvatar styleId={item.id} isDarkMode={isDarkMode} alt={item.label} />
                          </span>
                          <span className="text-[9px] font-medium truncate w-full text-center">
                            {item.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className={`pt-2.5 border-t ${theme.border} space-y-1.5`}>
                  <span className={`block text-[11px] font-bold uppercase tracking-wider ${theme.textMuted}`}>
                    Account Background Pattern
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {CREATIVE_PERSONAS.map((item) => {
                      const isPatSelected =
                        (activeProfile.bgPatternId || activeProfile.avatarStyleId) === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onUpdateProfile(activeProfile.id, { bgPatternId: item.id });
                            setStatusNotice({ type: 'ok', text: `Background pattern changed to ${item.label}.` });
                          }}
                          className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${theme.border} ${
                            isPatSelected ? theme.select : `${theme.header} ${theme.textMuted} ${theme.button}`
                          }`}
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: item.accent }}
                          />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Account Switcher / Add Profile Row */}
            <div className={`relative z-10 pt-2.5 border-t ${theme.border} flex flex-wrap items-center justify-between gap-2`}>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`text-[11px] font-bold flex items-center gap-1 mr-1 ${theme.textMuted}`}>
                  <Users className="w-3.5 h-3.5" /> Accounts:
                </span>
                {store.profiles.map((p) => {
                  const isActive = p.id === activeProfile.id;
                  return (
                    <div key={p.id} className="inline-flex items-center">
                      <button
                        type="button"
                        onClick={() => {
                          onSwitchProfile(p.id);
                          setNameDraft(p.name);
                          setEditingName(false);
                          setSelectedIds([]);
                          setConfirmClearAll(false);
                          setClearBrowserStage(0);
                        }}
                        className={`px-2.5 py-1 rounded-full border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${theme.border} ${
                          isActive ? theme.select : `${theme.card} ${theme.textMuted} ${theme.button}`
                        }`}
                      >
                        <span className={`w-4 h-4 rounded-full overflow-hidden border ${theme.border} flex items-center justify-center`}>
                          <LineArtAvatar
                            styleId={p.avatarStyleId}
                            customAvatar={p.avatar}
                            alt={p.name}
                            isDarkMode={isDarkMode}
                            className="w-full h-full"
                          />
                        </span>
                        <span className="max-w-[110px] truncate">{p.name}</span>
                      </button>
                      {store.profiles.length > 1 && isActive && (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteProfile(p.id);
                            setSelectedIds([]);
                          }}
                          className={`ml-1 p-1 rounded-full ${theme.button} text-red-400 cursor-pointer`}
                          title={`Delete account "${p.name}"`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}

                {!showNewProfile && (
                  <button
                    type="button"
                    onClick={() => setShowNewProfile(true)}
                    className={`px-2 py-1 rounded-full border border-dashed ${theme.border} ${theme.card} ${theme.button} ${theme.textMuted} text-[11px] font-medium flex items-center gap-1 cursor-pointer`}
                  >
                    <UserPlus className="w-3 h-3" />
                    New Account
                  </button>
                )}
              </div>

              {showNewProfile && (
                <form onSubmit={handleCreateProfile} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    autoFocus
                    maxLength={40}
                    value={newProfileName}
                    onChange={(e) => setNewProfileName(e.target.value)}
                    placeholder="Name (optional)..."
                    className={`px-2.5 py-1 rounded border ${theme.border} ${theme.card} ${theme.highlightText || theme.text} text-xs outline-none w-36`}
                  />
                  <button
                    type="submit"
                    className={`px-2.5 py-1 rounded border ${theme.border} ${theme.select} text-xs font-bold cursor-pointer`}
                  >
                    Create
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewProfile(false);
                      setNewProfileName('');
                    }}
                    className={`p-1 rounded ${theme.button} ${theme.textMuted} cursor-pointer`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}
            </div>

            {statusNotice && (
              <div
                className={`relative z-10 text-xs rounded-lg px-3 py-1.5 border ${theme.border} ${
                  statusNotice.type === 'warn' ? theme.statusWarn : theme.statusSuccess
                }`}
              >
                {statusNotice.text}
              </div>
            )}
          </div>

          {/* Saved Codes History Controls */}
          <div className={`px-4 sm:px-5 py-3 border-b ${theme.border} ${theme.header} space-y-2.5 shrink-0`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${theme.panelHeader}`}>
                <History className="w-3.5 h-3.5" />
                Saved Code History ({savedCodes.length})
              </div>

              {savedCodes.length > 0 && (
                <div className="relative flex-1 min-w-[170px] max-w-xs">
                  <Search className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${theme.textMuted}`} />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search saved codes..."
                    className={`w-full pl-8 pr-3 py-1.5 rounded-lg border ${theme.border} ${theme.card} ${theme.text} text-xs outline-none`}
                  />
                </div>
              )}
            </div>

            {savedCodes.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <label className={`inline-flex items-center gap-2 cursor-pointer select-none font-medium ${theme.text}`}>
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={handleToggleSelectAll}
                    className="rounded accent-amber-500 cursor-pointer"
                  />
                  <span>
                    {validSelectedIds.length > 0
                      ? `${validSelectedIds.length} selected`
                      : 'Select all'}
                  </span>
                </label>

                <div className="flex flex-wrap items-center gap-1.5">
                  {validSelectedIds.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={handleExportSelected}
                        className={`px-2.5 py-1 rounded border ${theme.border} ${theme.card} ${theme.text} ${theme.button} font-bold flex items-center gap-1 cursor-pointer`}
                      >
                        <Download className="w-3 h-3" />
                        Export Selected ({validSelectedIds.length})
                      </button>
                      <button
                        type="button"
                        onClick={handleDeleteSelected}
                        className="px-2.5 py-1 rounded border border-red-500/40 bg-red-500/10 text-red-400 hover:bg-red-500/20 font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Delete Selected ({validSelectedIds.length})
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={handleExportAll}
                    className={`px-2.5 py-1 rounded border ${theme.border} ${theme.card} ${theme.textMuted} ${theme.button} font-medium flex items-center gap-1 cursor-pointer`}
                    title="Download every saved file as .asm"
                  >
                    <Download className="w-3 h-3" />
                    Export All
                  </button>

                  {!confirmClearAll ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(true)}
                      className={`px-2.5 py-1 rounded border ${theme.border} ${theme.card} text-red-400 hover:bg-red-500/10 font-medium flex items-center gap-1 cursor-pointer`}
                    >
                      <Trash2 className="w-3 h-3" />
                      Clear History
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onClearCodeHistory(activeProfile.id);
                          setSelectedIds([]);
                          setConfirmClearAll(false);
                          setStatusNotice({ type: 'ok', text: 'Cleared saved history.' });
                        }}
                        className="px-2.5 py-1 rounded bg-red-600 text-white font-bold cursor-pointer"
                      >
                        Confirm Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearAll(false)}
                        className={`px-2 py-1 rounded border ${theme.border} ${theme.button} ${theme.textMuted} cursor-pointer`}
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Saved Code Items List */}
          <div className="flex-1 p-4 sm:p-5 space-y-2.5">
            {savedCodes.length === 0 ? (
              <div className={`text-center py-8 px-4 border border-dashed ${theme.border} rounded-xl space-y-2`}>
                <Code2 className={`w-8 h-8 mx-auto ${theme.textMuted} opacity-70`} />
                <p className={`text-sm font-semibold ${theme.text}`}>No saved codes yet</p>
                <p className={`text-xs max-w-sm mx-auto ${theme.textMuted}`}>
                  Click <strong>Save</strong> in the top bar (or <strong>Save Current</strong> above) to store assembly programs locally under {activeProfile.name}.
                </p>
              </div>
            ) : filteredCodes.length === 0 ? (
              <div className={`text-center py-8 text-xs italic ${theme.textMuted}`}>
                No saved programs match &ldquo;{searchQuery}&rdquo;.
              </div>
            ) : (
              filteredCodes.map((item) => {
                const isChecked = validSelectedIds.includes(item.id);
                const isLoaded = activeSavedId === item.id;
                const lines = item.code.split('\n');
                const snippetPreview = lines
                  .filter((l) => l.trim())
                  .slice(0, 2)
                  .join('\n');

                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3 transition-colors ${theme.header} ${
                      isChecked ? 'border-amber-500/60' : theme.border
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleItem(item.id)}
                        className="mt-1 rounded accent-amber-500 cursor-pointer shrink-0"
                        aria-label={`Select ${item.name}`}
                      />

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`text-xs sm:text-sm font-bold truncate ${theme.highlightText || theme.text}`}>
                              {item.name}
                            </span>
                            {isLoaded && (
                              <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${theme.statusSuccess}`}>
                                Active
                              </span>
                            )}
                          </div>
                          <span className={`text-[10px] font-mono ${theme.textMuted} shrink-0`}>
                            {lines.length} lines · {formatSavedTime(item.updatedAt)}
                          </span>
                        </div>

                        <pre className={`mt-1.5 p-2 rounded border ${theme.border} ${theme.card} font-mono text-[11px] leading-snug overflow-hidden whitespace-pre-wrap break-all max-h-14 ${theme.textMuted}`}>
                          {snippetPreview || '; Empty file'}
                        </pre>

                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onLoadCodeEntry(item);
                              onClose();
                            }}
                            className={`px-2.5 py-1 rounded-md border ${theme.border} ${theme.select} text-[11px] font-bold flex items-center gap-1 cursor-pointer`}
                          >
                            <FolderOpen className="w-3 h-3" />
                            Reuse in Editor
                          </button>

                          <button
                            type="button"
                            onClick={() => onExportCodeEntry(item.name, item.code)}
                            className={`px-2.5 py-1 rounded-md border ${theme.border} ${theme.card} ${theme.text} ${theme.button} text-[11px] font-medium flex items-center gap-1 cursor-pointer`}
                          >
                            <Download className="w-3 h-3" />
                            Export .asm
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onDeleteCodeEntries(activeProfile.id, [item.id]);
                              setSelectedIds((prev) => prev.filter((x) => x !== item.id));
                            }}
                            className={`ml-auto px-2 py-1 rounded-md border ${theme.border} ${theme.card} text-red-400 hover:bg-red-500/10 text-[11px] font-medium flex items-center gap-1 cursor-pointer`}
                            title="Delete saved code"
                          >
                            <Trash2 className="w-3 h-3" />
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Clear All Local Browser Data (Two-Step Confirmation) */}
          <div className={`px-4 sm:px-5 py-3.5 border-t ${theme.border} ${theme.header} shrink-0`}>
            {clearBrowserStage === 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={`text-[11px] ${theme.textMuted}`}>
                  Need a clean slate on this device?
                </span>
                <button
                  type="button"
                  onClick={() => setClearBrowserStage(1)}
                  className="px-3 py-1.5 rounded-lg border border-red-500/40 bg-red-500/10 text-red-400 hover:bg-red-500/20 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear Local Browser Data
                </button>
              </div>
            )}

            {clearBrowserStage === 1 && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className={`flex items-start gap-2 text-xs ${isDarkMode ? 'text-red-200' : 'text-red-800'}`}>
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
                  <span>
                    <strong>Confirm (1 of 2):</strong> This will delete all local accounts, profile photos, saved code history, theme preferences, and editor drafts stored in this browser.
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setClearBrowserStage(2)}
                    className="px-3 py-1.5 rounded-lg bg-red-600/90 hover:bg-red-600 text-white text-xs font-bold cursor-pointer"
                  >
                    Continue
                  </button>
                  <button
                    type="button"
                    onClick={() => setClearBrowserStage(0)}
                    className={`px-3 py-1.5 rounded-lg border ${theme.border} ${theme.card} ${theme.text} ${theme.button} text-xs font-medium cursor-pointer`}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {clearBrowserStage === 2 && (
              <div className="rounded-xl border-2 border-red-500 bg-red-500/15 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className={`flex items-start gap-2 text-xs ${isDarkMode ? 'text-red-100' : 'text-red-900'}`}>
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
                  <span>
                    <strong>Final Confirmation (2 of 2):</strong> This action cannot be undone. Permanently delete all locally saved content right now?
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllLocalData();
                      setSelectedIds([]);
                      setConfirmClearAll(false);
                      setClearBrowserStage(0);
                      setStatusNotice({ type: 'ok', text: 'All local browser data cleared.' });
                    }}
                    className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Yes, Delete Everything
                  </button>
                  <button
                    type="button"
                    onClick={() => setClearBrowserStage(0)}
                    className={`px-3 py-1.5 rounded-lg border ${theme.border} ${theme.card} ${theme.text} ${theme.button} text-xs font-medium cursor-pointer`}
                  >
                    Keep Data
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function UserProfileMenu({
  isOpen,
  onOpen,
  onClose,
  theme,
  isDarkMode,
  store,
  activeProfile,
  activeSavedId,
  currentCode,
  onUpdateProfile,
  onAddProfile,
  onSwitchProfile,
  onDeleteProfile,
  onLoadCodeEntry,
  onDeleteCodeEntries,
  onClearCodeHistory,
  onClearAllLocalData,
  onExportCodeEntry,
  onExportMultipleEntries,
  onOpenSaveModal,
}) {
  const savedCount = activeProfile?.savedCodes?.length || 0;

  return (
    <>
      <button
        type="button"
        onClick={onOpen}
        className={`relative w-8 h-8 sm:w-9 sm:h-9 rounded-full overflow-hidden border ${theme.border} ${theme.card} ${theme.button} ${
          activeProfile.avatar ? '' : 'p-0.5'
        } flex items-center justify-center shadow-sm cursor-pointer transition-transform hover:scale-105 shrink-0`}
        title={`${activeProfile.name} · Account & Saved Codes (${savedCount})`}
        aria-label={`Open account menu for ${activeProfile.name}`}
      >
        <LineArtAvatar
          styleId={activeProfile.avatarStyleId}
          customAvatar={activeProfile.avatar}
          alt={activeProfile.name}
          isDarkMode={isDarkMode}
          className="w-full h-full"
        />
      </button>

      {isOpen && (
        <ProfileHistoryModal
          onClose={onClose}
          theme={theme}
          isDarkMode={isDarkMode}
          store={store}
          activeProfile={activeProfile}
          activeSavedId={activeSavedId}
          currentCode={currentCode}
          onUpdateProfile={onUpdateProfile}
          onAddProfile={onAddProfile}
          onSwitchProfile={onSwitchProfile}
          onDeleteProfile={onDeleteProfile}
          onLoadCodeEntry={onLoadCodeEntry}
          onDeleteCodeEntries={onDeleteCodeEntries}
          onClearCodeHistory={onClearCodeHistory}
          onClearAllLocalData={onClearAllLocalData}
          onExportCodeEntry={onExportCodeEntry}
          onExportMultipleEntries={onExportMultipleEntries}
          onOpenSaveModal={onOpenSaveModal}
        />
      )}
    </>
  );
}
