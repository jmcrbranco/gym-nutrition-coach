import { STORAGE_KEY, createDefaultState, validateAppState } from './schema.js';

/**
 * Loads the persisted app state from a Storage backend (defaults to window.localStorage).
 * Falls back cleanly to createDefaultState() if empty or unreadable.
 * @param {Storage} [backend]
 */
export function loadState(backend = globalThis.localStorage) {
  try {
    const rawText = backend?.getItem(STORAGE_KEY);
    if (!rawText) {
      return createDefaultState();
    }
    const parsed = JSON.parse(rawText);
    const check = validateAppState(parsed);
    return check.ok && check.state ? check.state : createDefaultState();
  } catch {
    return createDefaultState();
  }
}

/**
 * Saves the app state to localStorage.
 * @param {object} state
 * @param {Storage} [backend]
 */
export function saveState(state, backend = globalThis.localStorage) {
  backend?.setItem(STORAGE_KEY, JSON.stringify(state));
}

/**
 * Serializes the full app state as pretty JSON for backup download.
 * @param {object} state
 * @returns {string}
 */
export function serializeBackup(state) {
  return JSON.stringify(state, null, 2);
}

/**
 * Parses and validates a full backup JSON string without mutating storage.
 * @param {string} jsonText
 * @returns {{ ok: boolean, errors: string[], state: object | null }}
 */
export function parseBackup(jsonText) {
  if (typeof jsonText !== 'string' || !jsonText.trim()) {
    return { ok: false, errors: ['Backup input is empty.'], state: null };
  }
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    return { ok: false, errors: [`Invalid JSON: ${err.message}`], state: null };
  }
  return validateAppState(parsed);
}

/**
 * Resets state to the starter defaults and saves.
 * @param {Storage} [backend]
 */
export function resetState(backend = globalThis.localStorage) {
  const fresh = createDefaultState();
  saveState(fresh, backend);
  return fresh;
}
