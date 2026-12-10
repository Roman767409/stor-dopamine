// UI themes: the data-theme attribute on <html> ("light", "dark" or "winter"); the tokens in
// styles/tokens.css follow it.
//
// - Light / Dark is the visitor's choice, kept in localStorage (COLOR_MODE_STORAGE_KEY).
//   On the first visit the system setting (prefers-color-scheme) picks one and it is saved,
//   so later changes of the system setting do not switch the site.
// - Winter is the theme bought in Extras ("classic" is the backend's name for "no theme").
//   It follows the signed-in user's active_theme (AuthContext) and, while it is on, it is
//   shown instead of Light / Dark. The last value is kept in localStorage (THEME_STORAGE_KEY).
//
// The inline script in index.html applies the same rules before the first paint (no flash of
// the wrong theme). Keep the storage keys and the rules in sync with it.

export const THEME_STORAGE_KEY = 'theme'
export const COLOR_MODE_STORAGE_KEY = 'color-mode'
export const DEFAULT_THEME = 'classic'
export const WINTER_THEME = 'winter'
export const LIGHT_MODE = 'light'
export const DARK_MODE = 'dark'

function isColorMode(value) {
  return value === LIGHT_MODE || value === DARK_MODE
}

function readStorage(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key, value) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // Storage is unavailable: the theme still applies until the page is reloaded
  }
}

// Starts from what index.html already applied
function readInitialState() {
  const shown = document.documentElement.dataset.theme
  const stored = readStorage(COLOR_MODE_STORAGE_KEY)
  const mode = isColorMode(stored) ? stored : shown === DARK_MODE ? DARK_MODE : LIGHT_MODE
  return { mode, winter: shown === WINTER_THEME, preview: null }
}

// { mode: 'light' | 'dark', winter: boolean, preview: theme shown by /dev/ui or null }
let state = readInitialState()
const listeners = new Set()

// The theme on screen: a dev preview, then Winter, then the Light / Dark choice
export function getShownTheme(current = state) {
  return current.preview ?? (current.winter ? WINTER_THEME : current.mode)
}

function update(changes) {
  state = { ...state, ...changes }
  document.documentElement.dataset.theme = getShownTheme()
  listeners.forEach((listener) => listener())
}

// Extras theme of the signed-in user: "winter" turns it on, anything else turns it off
export function applyTheme(theme) {
  const isWinter = theme === WINTER_THEME
  writeStorage(THEME_STORAGE_KEY, isWinter ? WINTER_THEME : null)
  if (isWinter !== state.winter) update({ winter: isWinter })
}

// Light / Dark choice of the visitor
export function setColorMode(mode) {
  if (!isColorMode(mode)) return
  writeStorage(COLOR_MODE_STORAGE_KEY, mode)
  if (mode !== state.mode) update({ mode })
}

// Shows a theme without saving anything (the /dev/ui sheet); null goes back to the real one
export function setThemePreview(theme) {
  update({ preview: theme ?? null })
}

// For useSyncExternalStore (hooks/useTheme.js)
export function subscribeTheme(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getThemeState() {
  return state
}

// A Light / Dark change in another tab applies here too
window.addEventListener('storage', (event) => {
  if (event.key === COLOR_MODE_STORAGE_KEY && isColorMode(event.newValue) && event.newValue !== state.mode) {
    update({ mode: event.newValue })
  }
})
