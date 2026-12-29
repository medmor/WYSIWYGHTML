const { app } = require('electron');
const fs = require('fs');
const path = require('path');

// Store file path in user data directory
const storePath = path.join(app.getPath('userData'), 'app-state.json');
const MAX_RECENT_FILES = 10;

let state = {
  lastFilePath: null,
  lastZoom: 100,
  theme: 'light',
  recentFiles: []
};

/**
 * Load state from disk
 */
function loadState() {
  try {
    if (fs.existsSync(storePath)) {
      const data = fs.readFileSync(storePath, 'utf8');
      const parsed = JSON.parse(data);
      const recent = Array.isArray(parsed.recentFiles) ? parsed.recentFiles : [];
      state = {
        ...state,
        ...parsed,
        recentFiles: recent.length > 0 ? recent : (parsed.lastFilePath ? [parsed.lastFilePath] : [])
      };
    }
  } catch (err) {
    console.error('Error loading state:', err);
  }
  return state;
}

/**
 * Save state to disk
 */
function saveState() {
  try {
    fs.writeFileSync(storePath, JSON.stringify(state, null, 2), 'utf8');
  } catch (err) {
    console.error('Error saving state:', err);
  }
}

/**
 * Get a state value
 * @param {string} key
 * @returns {*}
 */
function get(key) {
  return state[key];
}

/**
 * Set a state value
 * @param {string} key
 * @param {*} value
 */
function set(key, value) {
  state[key] = value;
  saveState();
}

/**
 * Get last file directory (for dialogs)
 * @returns {string|null}
 */
function getLastFileDir() {
  if (state.lastFilePath) {
    return path.dirname(state.lastFilePath);
  }
  return null;
}

/**
 * Normalize path for case-insensitive deduplication on Windows.
 */
function normalizeKey(filePath) {
  const normalized = path.normalize(filePath);
  return process.platform === 'win32' ? normalized.toLowerCase() : normalized;
}

/**
 * Return recent files (most recent first).
 * @returns {string[]}
 */
function getRecentFiles() {
  if (!Array.isArray(state.recentFiles)) {
    state.recentFiles = [];
  }
  return [...state.recentFiles];
}

/**
 * Add or promote a file path in the recent files history.
 * @param {string} filePath
 * @returns {string[]}
 */
function addRecentFile(filePath) {
  if (!filePath || typeof filePath !== 'string') return getRecentFiles();
  const normalized = path.normalize(filePath);
  const key = normalizeKey(normalized);
  const filtered = getRecentFiles().filter(p => normalizeKey(p) !== key);
  state.recentFiles = [normalized, ...filtered].slice(0, MAX_RECENT_FILES);
  saveState();
  return getRecentFiles();
}

/**
 * Remove a specific file path from the recent files history (e.g. if deleted).
 * @param {string} filePath
 * @returns {string[]}
 */
function removeRecentFile(filePath) {
  if (!filePath) return getRecentFiles();
  const key = normalizeKey(filePath);
  state.recentFiles = getRecentFiles().filter(p => normalizeKey(p) !== key);
  saveState();
  return getRecentFiles();
}

/**
 * Clear all recent files history.
 * @returns {string[]}
 */
function clearRecentFiles() {
  state.recentFiles = [];
  saveState();
  return [];
}

module.exports = {
  loadState,
  saveState,
  get,
  set,
  getLastFileDir,
  getRecentFiles,
  addRecentFile,
  removeRecentFile,
  clearRecentFiles
};
