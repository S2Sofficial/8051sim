const EDITOR_CODE_KEY = '8051sim_editor_code_v1';
const WORKSPACE_OPEN_KEY = '8051sim_workspace_open_v1';
const ACTIVE_VIEW_KEY = '8051sim_active_view_v1';
const GUEST_RUNS_KEY = '8051sim_guest_runs_v1';

export const GUEST_RUN_LIMIT = 10;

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

export function loadGuestRunCount() {
  try {
    const raw = localStorage.getItem(GUEST_RUNS_KEY);
    const parsed = Number.parseInt(raw ?? '0', 10);
    if (!Number.isFinite(parsed) || parsed < 0) return 0;
    return parsed;
  } catch {
    return 0;
  }
}

export function saveGuestRunCount(count) {
  try {
    const safeCount = Math.max(0, Math.floor(Number(count) || 0));
    localStorage.setItem(GUEST_RUNS_KEY, String(safeCount));
  } catch {
    // Ignore storage failures
  }
}
