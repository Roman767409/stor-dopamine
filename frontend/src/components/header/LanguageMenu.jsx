// Header language menu (screenshot 11): globe icon button that opens English / Polski /
// Українська, aligned to the right edge of the icon. It is the shared Dropdown with an icon
// trigger, so keyboard and screen-reader behavior are the same as for every select.
import { useTranslation } from 'react-i18next'
import { LANGUAGES } from '../../i18n'
import Dropdown from '../ui/Dropdown'
import { IconGlobe } from '../ui/icons'

const OPTIONS = LANGUAGES.map((language) => ({ value: language.code, label: language.name, lang: language.code }))

function LanguageMenu({ className = '' }) {
  const { t, i18n } = useTranslation()
  return (
    <Dropdown
      id="header-language"
      label={t('header.language')}
      hideLabel
      icon={<IconGlobe />}
      align="end"
      value={i18n.resolvedLanguage}
      options={OPTIONS}
      onChange={(code) => i18n.changeLanguage(code)}
      className={className}
    />
  )
}

export default LanguageMenu
