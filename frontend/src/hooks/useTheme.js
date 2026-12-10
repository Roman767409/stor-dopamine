// Current theme for components: { mode, winter, preview, theme, setColorMode }.
// `theme` is what is on screen ("light", "dark" or "winter"); `mode` is the saved Light / Dark
// choice, which stays the same while Winter is on.
import { useSyncExternalStore } from 'react'
import { getShownTheme, getThemeState, setColorMode, subscribeTheme } from '../utils/theme'

function useTheme() {
  const state = useSyncExternalStore(subscribeTheme, getThemeState)
  return { ...state, theme: getShownTheme(state), setColorMode }
}

export default useTheme
