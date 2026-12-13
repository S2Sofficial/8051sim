import React, { useState } from 'react';
import { Sparkles, Check, Shuffle, X } from 'lucide-react';
import { CREATIVE_PERSONAS } from '../data/profileStyles';
import { LineArtAvatar, ProfileBackgroundPattern } from './ProfileArt';

function FirstTimeNameModalBody({
  onClose,
  theme,
  isDarkMode,
  activeProfile,
  onSaveSetup,
}) {
  const [nameDraft, setNameDraft] = useState(activeProfile.name || CREATIVE_PERSONAS[0].defaultName);
  const [styleId, setStyleId] = useState(activeProfile.avatarStyleId || CREATIVE_PERSONAS[0].id);
  const [patternId, setPatternId] = useState(activeProfile.bgPatternId || activeProfile.avatarStyleId || CREATIVE_PERSONAS[0].id);

  const handleShuffle = () => {
    const others = CREATIVE_PERSONAS.filter((p) => p.id !== styleId);
    const pick = others[Math.floor(Math.random() * others.length)] || CREATIVE_PERSONAS[0];
    setNameDraft(pick.defaultName);
    setStyleId(pick.id);
    setPatternId(pick.id);
  };

  const handleConfirm = (e) => {
    e?.preventDefault();
    onSaveSetup({
      name: nameDraft.trim() || activeProfile.name,
      avatarStyleId: styleId,
      bgPatternId: patternId,
      hasNamedProfile: true,
    });
    onClose();
  };

  const handleKeepSuggested = () => {
    onSaveSetup({
      name: activeProfile.name,
      avatarStyleId: styleId,
      bgPatternId: patternId,
      hasNamedProfile: true,
    });
    onClose();
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${theme.modalOverlay}`}
      onClick={handleKeepSuggested}
    >
      <div
        className={`relative ${theme.card} border ${theme.border} w-full max-w-md rounded-2xl shadow-2xl overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-profile-title"
      >
        <ProfileBackgroundPattern patternId={patternId} theme={theme} isDarkMode={isDarkMode} />

        <div className={`relative z-10 px-5 py-4 border-b ${theme.border} ${theme.header}/85 flex items-center justify-between gap-3`}>
          <div className="flex items-center gap-2">
            <Sparkles className={`w-4 h-4 ${theme.accent}`} />
            <h2 id="welcome-profile-title" className={`text-sm sm:text-base font-bold ${theme.highlightText || theme.text}`}>
              Personalize Your Workspace
            </h2>
          </div>
          <button
            type="button"
            onClick={handleKeepSuggested}
            className={`p-1.5 rounded-lg border ${theme.border} ${theme.button} ${theme.textMuted} cursor-pointer`}
            aria-label="Keep default name"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="relative z-10 p-5 space-y-4">
          <div className="flex items-center gap-4">
            <div className={`w-16 h-16 rounded-full border-2 ${theme.border} ${theme.card} p-1 shrink-0 shadow-sm`}>
              <LineArtAvatar styleId={styleId} isDarkMode={isDarkMode} alt={nameDraft} />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <p className={`text-xs font-medium ${theme.textMuted}`}>
                Your code history and saved programs are stored locally under your personal profile.
              </p>
              <button
                type="button"
                onClick={handleShuffle}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${theme.border} ${theme.card} ${theme.button} ${theme.accent} text-[11px] font-bold cursor-pointer`}
              >
                <Shuffle className="w-3 h-3" />
                Shuffle Persona &amp; Art
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="first-time-profile-name" className={`block text-xs font-bold ${theme.text}`}>
              Your Name
            </label>
            <input
              id="first-time-profile-name"
              type="text"
              autoFocus
              maxLength={40}
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              placeholder="Enter your name..."
              className={`w-full px-3 py-2 rounded-lg border ${theme.border} ${theme.card} ${theme.highlightText || theme.text} text-sm font-semibold outline-none focus:ring-2 focus:ring-amber-500/40`}
            />
          </div>

          <div className="space-y-1.5">
            <span className={`block text-[11px] font-bold ${theme.textMuted}`}>
              Choose Line-Art Avatar Style
            </span>
            <div className="grid grid-cols-8 gap-1.5">
              {CREATIVE_PERSONAS.map((item) => {
                const selected = item.id === styleId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setStyleId(item.id);
                      setPatternId(item.id);
                    }}
                    title={`${item.defaultName} · ${item.label}`}
                    className={`aspect-square rounded-full p-1 border transition-all cursor-pointer ${
                      selected
                        ? `border-2 border-amber-400 ${theme.select} scale-105`
                        : `${theme.border} ${theme.card} ${theme.button}`
                    }`}
                  >
                    <LineArtAvatar styleId={item.id} isDarkMode={isDarkMode} alt={item.label} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              className={`flex-1 px-4 py-2.5 rounded-lg border ${theme.border} ${theme.select} font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer`}
            >
              <Check className="w-4 h-4" />
              Save Name &amp; Continue
            </button>
            <button
              type="button"
              onClick={handleKeepSuggested}
              className={`px-3.5 py-2.5 rounded-lg border ${theme.border} ${theme.card} ${theme.button} ${theme.textMuted} font-bold text-xs cursor-pointer`}
            >
              Later
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function FirstTimeNameModal(props) {
  if (!props.isOpen) return null;
  return <FirstTimeNameModalBody {...props} />;
}
