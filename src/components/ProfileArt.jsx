import React, { useId } from 'react';
import { getPersonaById } from '../data/profileStyles';

function renderAvatarArtwork(styleId, strokeColor, accent, secondary) {
  switch (styleId) {
    case 'oscilloscope':
      return (
        <>
          <circle cx="32" cy="32" r="24" stroke={strokeColor} strokeOpacity="0.35" strokeWidth="1.5" />
          <circle cx="32" cy="32" r="15" stroke={accent} strokeWidth="1.8" strokeDasharray="4 3" />
          <path
            d="M 10 35 L 18 35 L 18 22 L 28 22 L 28 42 L 38 42 L 38 22 L 46 22 L 46 35 L 54 35"
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="22" r="3" fill={accent} stroke={strokeColor} strokeWidth="1.4" />
          <circle cx="46" cy="35" r="3.2" fill={secondary} stroke={strokeColor} strokeWidth="1.4" />
        </>
      );
    case 'pcb-trace':
      return (
        <>
          <path
            d="M 10 20 L 22 20 L 30 28 L 46 28 M 10 44 L 24 44 L 34 34 L 54 34 M 22 10 L 22 20 M 40 54 L 40 42 L 48 34"
            stroke={strokeColor}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="22" cy="20" r="4" fill={accent} stroke={strokeColor} strokeWidth="1.5" />
          <circle cx="48" cy="28" r="4" fill={secondary} stroke={strokeColor} strokeWidth="1.5" />
          <circle cx="24" cy="44" r="3.5" fill={secondary} stroke={strokeColor} strokeWidth="1.5" />
          <circle cx="40" cy="42" r="2.6" fill={accent} />
        </>
      );
    case 'hex-lattice':
      return (
        <>
          <polygon
            points="32,8 52,20 52,44 32,56 12,44 12,20"
            stroke={strokeColor}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <polygon
            points="32,17 44,24 44,40 32,47 20,40 20,24"
            stroke={accent}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M 32 8 L 32 17 M 52 44 L 44 40 M 12 44 L 20 40" stroke={strokeColor} strokeWidth="1.6" />
          <circle cx="32" cy="32" r="5.5" fill={accent} stroke={strokeColor} strokeWidth="1.6" />
          <circle cx="32" cy="32" r="2" fill={secondary} />
        </>
      );
    case 'coil-orbit':
      return (
        <>
          <ellipse cx="32" cy="32" rx="23" ry="10" transform="rotate(-32 32 32)" stroke={strokeColor} strokeWidth="1.9" />
          <ellipse cx="32" cy="32" rx="23" ry="10" transform="rotate(32 32 32)" stroke={accent} strokeWidth="1.9" />
          <circle cx="32" cy="32" r="6" fill={accent} stroke={strokeColor} strokeWidth="1.6" />
          <circle cx="32" cy="32" r="2.2" fill={secondary} />
          <circle cx="48" cy="20" r="3.2" fill={secondary} stroke={strokeColor} strokeWidth="1.3" />
          <circle cx="16" cy="44" r="3.2" fill={accent} stroke={strokeColor} strokeWidth="1.3" />
        </>
      );
    case 'harmonic-wave':
      return (
        <>
          <line x1="8" y1="32" x2="56" y2="32" stroke={strokeColor} strokeOpacity="0.35" strokeWidth="1.4" strokeDasharray="3 3" />
          <path
            d="M 8 32 C 14 14, 22 14, 28 32 C 34 50, 42 50, 48 32 C 51 23, 54 20, 56 20"
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M 8 32 C 16 48, 24 48, 32 32 C 40 16, 48 16, 56 32"
            stroke={accent}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <circle cx="19" cy="19" r="3.4" fill={accent} stroke={strokeColor} strokeWidth="1.3" />
          <circle cx="41" cy="44" r="3.4" fill={secondary} stroke={strokeColor} strokeWidth="1.3" />
        </>
      );
    case 'silicon-die':
      return (
        <>
          <rect x="19" y="19" width="26" height="26" rx="5" stroke={strokeColor} strokeWidth="2.1" />
          <rect x="25" y="25" width="14" height="14" rx="2.5" stroke={accent} strokeWidth="1.7" />
          <path
            d="M 25 11 V 19 M 32 11 V 19 M 39 11 V 19 M 25 45 V 53 M 32 45 V 53 M 39 45 V 53 M 11 25 H 19 M 11 32 H 19 M 11 39 H 19 M 45 25 H 53 M 45 32 H 53 M 45 39 H 53"
            stroke={strokeColor}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="32" cy="32" r="3.5" fill={accent} />
          <circle cx="23" cy="23" r="2" fill={secondary} />
        </>
      );
    case 'logic-knot':
      return (
        <>
          <path
            d="M 22 32 C 11 32, 11 16, 22 16 C 33 16, 31 48, 42 48 C 53 48, 53 32, 42 32 C 31 32, 33 16, 42 16 C 53 16, 53 32, 42 32"
            stroke={strokeColor}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M 22 32 C 11 32, 11 48, 22 48 C 31 48, 31 32, 22 32"
            stroke={accent}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle cx="22" cy="24" r="3.5" fill={accent} stroke={strokeColor} strokeWidth="1.4" />
          <circle cx="42" cy="40" r="3.5" fill={secondary} stroke={strokeColor} strokeWidth="1.4" />
        </>
      );
    case 'quartz-clock':
    default:
      return (
        <>
          <circle cx="32" cy="32" r="22" stroke={strokeColor} strokeWidth="2" />
          <path
            d="M 32 14 V 18 M 32 46 V 50 M 14 32 H 18 M 46 32 H 50 M 19 19 L 22 22 M 42 42 L 45 45 M 45 19 L 42 22 M 22 42 L 19 45"
            stroke={strokeColor}
            strokeOpacity="0.65"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <path d="M 32 32 L 32 19 M 32 32 L 42 38" stroke={accent} strokeWidth="2.3" strokeLinecap="round" />
          <circle cx="32" cy="32" r="4.2" fill={accent} stroke={strokeColor} strokeWidth="1.4" />
          <circle cx="42" cy="38" r="2.6" fill={secondary} />
        </>
      );
  }
}

export function LineArtAvatar({
  styleId,
  customAvatar = null,
  alt = 'User profile avatar',
  className = 'w-full h-full',
  isDarkMode = false,
}) {
  if (customAvatar) {
    return (
      <img
        src={customAvatar}
        alt={alt}
        className={`${className} object-cover`}
      />
    );
  }

  const persona = getPersonaById(styleId);
  const strokeColor = isDarkMode ? '#e2e8f0' : '#1e293b';

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      role="img"
      aria-label={alt}
    >
      {renderAvatarArtwork(persona.id, strokeColor, persona.accent, persona.secondary)}
    </svg>
  );
}

function renderBackgroundTile(styleId) {
  switch (styleId) {
    case 'oscilloscope':
      return (
        <path
          d="M 0 40 L 18 40 L 18 16 L 42 16 L 42 64 L 66 64 L 66 16 L 80 16 M 20 80 A 20 20 0 0 1 60 80 M 54 28 A 10 10 0 1 1 53.9 27.9"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      );
    case 'pcb-trace':
      return (
        <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <path d="M 0 20 H 24 L 38 34 H 80 M 0 58 H 18 L 32 44 H 56 L 70 58 H 80 M 44 0 V 22 M 26 80 V 64" />
          <circle cx="38" cy="34" r="4" />
          <circle cx="56" cy="44" r="3.5" />
          <circle cx="18" cy="58" r="3" />
        </g>
      );
    case 'hex-lattice':
      return (
        <g fill="none" stroke="currentColor" strokeWidth="1.4">
          <polygon points="40,6 68,22 68,54 40,70 12,54 12,22" />
          <circle cx="40" cy="38" r="7" />
          <path d="M 40 6 V 31 M 68 54 L 46 42 M 12 54 L 34 42" />
        </g>
      );
    case 'coil-orbit':
      return (
        <g fill="none" stroke="currentColor" strokeWidth="1.4">
          <ellipse cx="40" cy="40" rx="34" ry="14" transform="rotate(-30 40 40)" />
          <ellipse cx="40" cy="40" rx="34" ry="14" transform="rotate(30 40 40)" />
          <circle cx="40" cy="40" r="5" />
          <circle cx="64" cy="22" r="3" />
        </g>
      );
    case 'harmonic-wave':
      return (
        <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <path d="M 0 28 C 20 4, 40 52, 60 28 C 70 16, 75 20, 80 28" />
          <path d="M 0 58 C 20 82, 40 34, 60 58 C 70 70, 75 66, 80 58" />
          <circle cx="20" cy="18" r="3.5" />
          <circle cx="60" cy="58" r="3.5" />
        </g>
      );
    case 'silicon-die':
      return (
        <g fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
          <rect x="20" y="20" width="40" height="40" rx="6" />
          <rect x="30" y="30" width="20" height="20" rx="3" />
          <path d="M 28 10 V 20 M 40 10 V 20 M 52 10 V 20 M 28 60 V 70 M 40 60 V 70 M 52 60 V 70 M 10 28 H 20 M 10 40 H 20 M 10 52 H 20 M 60 28 H 70 M 60 40 H 70 M 60 52 H 70" />
        </g>
      );
    case 'logic-knot':
      return (
        <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <path d="M 22 40 C 6 40, 6 16, 22 16 C 38 16, 42 64, 58 64 C 74 64, 74 40, 58 40 C 42 40, 38 16, 58 16 C 74 16, 74 40, 58 40" />
          <circle cx="22" cy="28" r="4" />
          <circle cx="58" cy="52" r="4" />
        </g>
      );
    case 'quartz-clock':
    default:
      return (
        <g fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
          <circle cx="40" cy="40" r="28" />
          <path d="M 40 16 V 22 M 40 58 V 64 M 16 40 H 22 M 58 40 H 64 M 40 40 L 40 24 M 40 40 L 52 46" />
          <circle cx="40" cy="40" r="4.5" />
        </g>
      );
  }
}

export function ProfileBackgroundPattern({
  patternId,
  theme,
  isDarkMode = false,
  className = '',
}) {
  const uid = useId().replace(/:/g, '');
  const tileId = `profile-bg-tile-${uid}`;
  const persona = getPersonaById(patternId);

  return (
    <div
      aria-hidden="true"
      className={`absolute inset-0 pointer-events-none select-none overflow-hidden ${className}`}
    >
      <svg
        className={`w-full h-full ${theme?.textMuted || ''} ${isDarkMode ? 'opacity-[0.11]' : 'opacity-[0.09]'}`}
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id={tileId}
            width="80"
            height="80"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-8)"
          >
            {renderBackgroundTile(persona.id)}
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${tileId})`} />
      </svg>

      {/* Large signature faint watermark motif on the right edge */}
      <div
        className={`absolute -right-8 -bottom-8 w-52 h-52 sm:w-64 sm:h-64 ${
          isDarkMode ? 'opacity-[0.12]' : 'opacity-[0.10]'
        }`}
      >
        <LineArtAvatar
          styleId={persona.id}
          isDarkMode={isDarkMode}
          className="w-full h-full"
          alt=""
        />
      </div>
    </div>
  );
}
