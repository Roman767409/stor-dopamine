// Light / Dark switch (saved in the browser, see utils/theme.js). Hidden while the Winter
// theme from Extras is on: it replaces both, and Extras is where it is turned off.
// `showLabels` adds the words next to the icons (the phone menu has room for them).
// D2 moves it into the profile menu (screenshot 27).
import { useTranslation } from 'react-i18next'
import useTheme from '../hooks/useTheme'
import { DARK_MODE, LIGHT_MODE } from '../utils/theme'
import { IconMoon, IconSun } from './ui/icons'

const MODES = [
  { mode: LIGHT_MODE, key: 'header.themeLight', Icon: IconSun },
  { mode: DARK_MODE, key: 'header.themeDark', Icon: IconMoon },
]

function ThemeSwitcher({ showLabels = false, className = '' }) {
  const { t } = useTranslation()
  const { mode, winter, setColorMode } = useTheme()
  if (winter) return null

  return (
    <div role="group" aria-label={t('header.theme')} className={`segmented shrink-0 ${className}`}>
      {MODES.map(({ mode: option, key, Icon }) => (
        <button
          key={option}
          type="button"
          aria-pressed={mode === option}
          aria-label={showLabels ? undefined : t(key)}
          title={showLabels ? undefined : t(key)}
          onClick={() => setColorMode(option)}
        >
          <Icon />
          {showLabels && <span>{t(key)}</span>}
        </button>
      ))}
    </div>
  )
}

export default ThemeSwitcher
