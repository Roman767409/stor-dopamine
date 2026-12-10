// Compact EN / PL / UA switch in the segmented style (phone menu, log-in page); the current
// language is the active segment. The header on wider screens uses LanguageMenu instead.
// The choice is saved by the i18n setup (localStorage "lang") on every change.
import { useTranslation } from 'react-i18next'
import { LANGUAGES } from '../i18n'

function LanguageSwitcher({ className = '' }) {
  const { t, i18n } = useTranslation()
  const current = i18n.resolvedLanguage

  return (
    <div role="group" aria-label={t('header.language')} className={`segmented shrink-0 ${className}`}>
      {LANGUAGES.map((language) => {
        const isCurrent = language.code === current
        return (
          <button
            key={language.code}
            type="button"
            lang={language.code}
            aria-label={language.name}
            aria-pressed={isCurrent}
            onClick={() => {
              if (!isCurrent) i18n.changeLanguage(language.code)
            }}
          >
            {language.label}
          </button>
        )
      })}
    </div>
  )
}

export default LanguageSwitcher
