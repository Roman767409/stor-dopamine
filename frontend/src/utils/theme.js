// UI theme from Extras: "classic" (default) or "winter".
// The theme is the data-theme attribute on <html>; index.css re-defines the palette
// for it. The last theme of a signed-in user is kept in localStorage, so the inline
// script in index.html applies it before the first paint (no flash of the classic
// colors). Keep THEME_STORAGE_KEY in sync with that script.

export const THEME_STORAGE_KEY = 'theme'
export const DEFAULT_THEME = 'classic'
export const WINTER_THEME = 'winter'

// Sets the theme on <html> and remembers it; anything unknown means classic
export function applyTheme(theme) {
  const isWinter = theme === WINTER_THEME
  const root = document.documentElement
  if (isWinter) root.dataset.theme = WINTER_THEME
  else delete root.dataset.theme
  try {
    if (isWinter) localStorage.setItem(THEME_STORAGE_KEY, WINTER_THEME)
    else localStorage.removeItem(THEME_STORAGE_KEY)
  } catch {
    // Storage is unavailable: the theme still applies until the page is reloaded
  }
}
