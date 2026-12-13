import { CREATIVE_PERSONAS, pickRandomPersona } from '../data/profileStyles.js';

const EDITOR_CODE_KEY = '8051sim_editor_code_v1';
const WORKSPACE_OPEN_KEY = '8051sim_workspace_open_v1';
const ACTIVE_VIEW_KEY = '8051sim_active_view_v1';
const PROFILES_STORE_KEY = '8051sim_user_profiles_v1';
const CACHED_VISITORS_KEY = '8051sim_cached_visitors_v1';
const THEME_ID_KEY = '8051_theme_id';
const LEGACY_THEME_KEY = '8051_theme';

export const DEFAULT_PROFILE_ID = 'user-primary';

export function loadSavedCode(fallbackCode) {
  try {
    const saved = localStorage.getItem(EDITOR_CODE_KEY);
    return typeof saved === 'string' ? saved : fallbackCode;
  } catch {
    return fallbackCode;
  }
}

export function saveEditorCode(code) {
  try {
    if (typeof code === 'string') {
      localStorage.setItem(EDITOR_CODE_KEY, code);
    }
  } catch {
    // Ignore storage failures (e.g. private browsing / quota exceeded)
  }
}

export function loadWorkspaceOpen() {
  try {
    return sessionStorage.getItem(WORKSPACE_OPEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveWorkspaceOpen(isOpen) {
  try {
    if (isOpen) {
      sessionStorage.setItem(WORKSPACE_OPEN_KEY, '1');
    } else {
      sessionStorage.removeItem(WORKSPACE_OPEN_KEY);
    }
  } catch {
    // Ignore storage failures
  }
}

export function loadActiveView(fallback = 'sim') {
  try {
    const saved = sessionStorage.getItem(ACTIVE_VIEW_KEY);
    const allowed = new Set(['sim', 'trainer', 'serial', 'trace', 'hex']);
    return saved && allowed.has(saved) ? saved : fallback;
  } catch {
    return fallback;
  }
}

export function saveActiveView(view) {
  try {
    sessionStorage.setItem(ACTIVE_VIEW_KEY, view);
  } catch {
    // Ignore storage failures
  }
}

function createId(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

const VALID_STYLE_IDS = new Set(CREATIVE_PERSONAS.map((p) => p.id));

function createDefaultStore() {
  const persona = pickRandomPersona();
  return {
    activeProfileId: DEFAULT_PROFILE_ID,
    profiles: [
      {
        id: DEFAULT_PROFILE_ID,
        name: persona.defaultName,
        avatar: null,
        avatarStyleId: persona.id,
        bgPatternId: persona.id,
        hasNamedProfile: false,
        createdAt: Date.now(),
        savedCodes: [],
      },
    ],
  };
}

function normalizeProfile(raw, idx, usedIds) {
  const isLegacyDeveloper =
    !raw?.avatarStyleId &&
    (raw?.name === 'Developer' || !raw?.name || !String(raw.name).trim());

  const fallbackPersona = pickRandomPersona(Array.from(usedIds));
  const resolvedStyleId = VALID_STYLE_IDS.has(raw?.avatarStyleId)
    ? raw.avatarStyleId
    : fallbackPersona.id;
  const resolvedPatternId = VALID_STYLE_IDS.has(raw?.bgPatternId)
    ? raw.bgPatternId
    : resolvedStyleId;

  usedIds.add(resolvedPatternId);

  const name = isLegacyDeveloper
    ? fallbackPersona.defaultName
    : typeof raw?.name === 'string' && raw.name.trim()
      ? raw.name.trim()
      : fallbackPersona.defaultName;

  const avatar =
    typeof raw?.avatar === 'string' && raw.avatar.startsWith('data:image/')
      ? raw.avatar
      : null;

  const hasNamedProfile =
    typeof raw?.hasNamedProfile === 'boolean'
      ? raw.hasNamedProfile
      : !isLegacyDeveloper;

  const savedCodes = Array.isArray(raw?.savedCodes)
    ? raw.savedCodes
        .filter((item) => item && typeof item.code === 'string')
        .map((item, cIdx) => ({
          id: typeof item.id === 'string' && item.id ? item.id : createId(`code-${cIdx}`),
          name: typeof item.name === 'string' && item.name.trim() ? item.name.trim() : 'Untitled Program',
          code: item.code,
          createdAt: Number(item.createdAt) || Date.now(),
          updatedAt: Number(item.updatedAt) || Number(item.createdAt) || Date.now(),
        }))
    : [];

  return {
    id: typeof raw?.id === 'string' && raw.id ? raw.id : createId(`user-${idx}`),
    name,
    avatar,
    avatarStyleId: resolvedStyleId,
    bgPatternId: resolvedPatternId,
    hasNamedProfile,
    createdAt: Number(raw?.createdAt) || Date.now(),
    savedCodes,
  };
}

export function saveProfilesStore(store) {
  try {
    localStorage.setItem(PROFILES_STORE_KEY, JSON.stringify(store));
    return { ok: true };
  } catch {
    return { ok: false, error: 'Browser storage quota reached. Try removing older items or using a smaller photo.' };
  }
}

export function loadProfilesStore() {
  try {
    const raw = localStorage.getItem(PROFILES_STORE_KEY);
    if (!raw) {
      const initial = createDefaultStore();
      saveProfilesStore(initial);
      return initial;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.profiles) || parsed.profiles.length === 0) {
      const initial = createDefaultStore();
      saveProfilesStore(initial);
      return initial;
    }
    const usedIds = new Set();
    const profiles = parsed.profiles.map((p, idx) => normalizeProfile(p, idx, usedIds));
    const hasActive = profiles.some((p) => p.id === parsed.activeProfileId);
    const normalized = {
      activeProfileId: hasActive ? parsed.activeProfileId : profiles[0].id,
      profiles,
    };
    saveProfilesStore(normalized);
    return normalized;
  } catch {
    const initial = createDefaultStore();
    saveProfilesStore(initial);
    return initial;
  }
}

export function clearAllLocalBrowserData() {
  try {
    localStorage.removeItem(PROFILES_STORE_KEY);
    localStorage.removeItem(EDITOR_CODE_KEY);
    localStorage.removeItem(CACHED_VISITORS_KEY);
    localStorage.removeItem(THEME_ID_KEY);
    localStorage.removeItem(LEGACY_THEME_KEY);
    sessionStorage.removeItem(ACTIVE_VIEW_KEY);
  } catch {
    // Ignore storage removal errors
  }
  const fresh = createDefaultStore();
  saveProfilesStore(fresh);
  return fresh;
}

export function getActiveProfile(store) {
  return store.profiles.find((p) => p.id === store.activeProfileId) || store.profiles[0];
}

export function addProfileToStore(store, name, options = {}) {
  const usedIds = store.profiles.map((p) => p.bgPatternId || p.avatarStyleId).filter(Boolean);
  const persona = pickRandomPersona(usedIds);
  const trimmed = typeof name === 'string' ? name.trim().slice(0, 40) : '';
  const hasCustomName = Boolean(trimmed);

  const nextProfile = {
    id: createId('user'),
    name: hasCustomName ? trimmed : persona.defaultName,
    avatar: null,
    avatarStyleId: VALID_STYLE_IDS.has(options.avatarStyleId) ? options.avatarStyleId : persona.id,
    bgPatternId: VALID_STYLE_IDS.has(options.bgPatternId) ? options.bgPatternId : persona.id,
    hasNamedProfile: hasCustomName,
    createdAt: Date.now(),
    savedCodes: [],
  };
  return {
    activeProfileId: nextProfile.id,
    profiles: [...store.profiles, nextProfile],
  };
}

export function switchProfileInStore(store, profileId) {
  if (!store.profiles.some((p) => p.id === profileId)) return store;
  return { ...store, activeProfileId: profileId };
}

export function updateProfileInStore(store, profileId, patch) {
  return {
    ...store,
    profiles: store.profiles.map((p) => {
      if (p.id !== profileId) return p;
      const nextName =
        typeof patch.name === 'string'
          ? (patch.name.trim().slice(0, 40) || p.name)
          : p.name;
      const nextAvatar = patch.avatar !== undefined ? patch.avatar : p.avatar;
      const nextStyleId = VALID_STYLE_IDS.has(patch.avatarStyleId)
        ? patch.avatarStyleId
        : p.avatarStyleId;
      const nextPatternId = VALID_STYLE_IDS.has(patch.bgPatternId)
        ? patch.bgPatternId
        : p.bgPatternId;
      const nextHasNamed =
        typeof patch.hasNamedProfile === 'boolean'
          ? patch.hasNamedProfile
          : p.hasNamedProfile;
      return {
        ...p,
        name: nextName,
        avatar: nextAvatar,
        avatarStyleId: nextStyleId,
        bgPatternId: nextPatternId,
        hasNamedProfile: nextHasNamed,
      };
    }),
  };
}

export function deleteProfileFromStore(store, profileId) {
  if (store.profiles.length <= 1) return store;
  const remaining = store.profiles.filter((p) => p.id !== profileId);
  const nextActive = store.activeProfileId === profileId ? remaining[0].id : store.activeProfileId;
  return {
    activeProfileId: nextActive,
    profiles: remaining,
  };
}

export function saveCodeEntryInStore(store, profileId, { id = null, name, code }) {
  const cleanName = typeof name === 'string' && name.trim() ? name.trim().slice(0, 64) : 'Untitled Program';
  const now = Date.now();
  let savedEntry = null;

  const profiles = store.profiles.map((p) => {
    if (p.id !== profileId) return p;
    if (id && p.savedCodes.some((item) => item.id === id)) {
      const updated = p.savedCodes.map((item) => {
        if (item.id !== id) return item;
        savedEntry = { ...item, name: cleanName, code, updatedAt: now };
        return savedEntry;
      });
      const movedToTop = [savedEntry, ...updated.filter((item) => item.id !== id)];
      return { ...p, savedCodes: movedToTop };
    }

    savedEntry = {
      id: createId('asm'),
      name: cleanName,
      code,
      createdAt: now,
      updatedAt: now,
    };
    return { ...p, savedCodes: [savedEntry, ...p.savedCodes] };
  });

  return {
    store: { ...store, profiles },
    savedEntry,
  };
}

export function deleteCodeEntriesInStore(store, profileId, ids) {
  const idSet = new Set(ids);
  return {
    ...store,
    profiles: store.profiles.map((p) =>
      p.id === profileId
        ? { ...p, savedCodes: p.savedCodes.filter((item) => !idSet.has(item.id)) }
        : p
    ),
  };
}

export function clearCodeHistoryInStore(store, profileId) {
  return {
    ...store,
    profiles: store.profiles.map((p) =>
      p.id === profileId ? { ...p, savedCodes: [] } : p
    ),
  };
}

export function sanitizeAsmFilename(name) {
  const base = (typeof name === 'string' ? name : 'program')
    .trim()
    .replace(/\.asm$/i, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || 'program'}.asm`;
}

export function exportAsmFile(name, code) {
  const blob = new Blob([code ?? ''], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = sanitizeAsmFilename(name);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportMultipleAsmFiles(entries) {
  entries.forEach((entry, idx) => {
    setTimeout(() => {
      exportAsmFile(entry.name, entry.code);
    }, idx * 160);
  });
}

export function suggestCodeName(code, existingCount = 0) {
  if (typeof code === 'string') {
    const firstLine = code.split('\n')[0]?.trim() || '';
    if (firstLine.startsWith(';')) {
      const cleaned = firstLine.replace(/^;+\s*/, '').replace(/[:\-–—]+$/, '').trim();
      if (cleaned.length >= 2 && cleaned.length <= 48) {
        return cleaned;
      }
    }
  }
  return `8051 Program ${existingCount + 1}`;
}

export function resizeAvatarFile(file, maxSize = 192) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type?.startsWith('image/')) {
      reject(new Error('Please choose a valid image file.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file could not be decoded as an image.'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas is unavailable for image resizing.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
