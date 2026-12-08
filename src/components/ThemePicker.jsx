import React, { useState, useRef, useEffect } from 'react';
import { Palette, Check, ChevronDown } from 'lucide-react';
import { THEMES } from '../data/constants';

export default function ThemePicker({ themeId, onChangeTheme, theme }) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen]);

  const themeList = Object.values(THEMES);

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border ${theme.border} ${theme.card} ${theme.text} ${theme.button} text-xs font-medium transition-colors`}
        title={`Theme: ${theme.name}`}
      >
        <Palette className={`w-3.5 h-3.5 ${theme.accent}`} />
        <span className="hidden sm:inline max-w-[110px] truncate">{theme.name}</span>
        <ChevronDown className={`w-3 h-3 ${theme.textMuted} transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div
          className={`absolute right-0 mt-2 w-56 rounded-xl border ${theme.border} ${theme.card} shadow-2xl py-1.5 z-50`}
        >
          <div className={`px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${theme.textMuted}`}>
            Color Themes
          </div>
          <div className="max-h-72 overflow-y-auto">
            {themeList.map((item) => {
              const active = item.id === themeId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onChangeTheme(item.id);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs text-left transition-colors ${
                    active ? `${theme.select} font-bold` : `${theme.text} ${theme.button}`
                  }`}
                >
                  <span className="flex items-center gap-0.5 shrink-0">
                    {item.swatch.map((hex, i) => (
                      <span
                        key={i}
                        className="w-2.5 h-2.5 rounded-full border border-black/20"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </span>
                  <span className="flex-1 truncate">{item.name}</span>
                  <span className={`text-[9px] uppercase ${active ? 'opacity-90' : theme.textMuted}`}>
                    {item.isDark ? 'Dark' : 'Light'}
                  </span>
                  {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
