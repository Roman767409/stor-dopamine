// i18next setup: English by default, the user's choice is kept in localStorage under "lang".
// The browser language is ignored.
// English (also the fallback for a missing key) is in the main bundle; Polish and Ukrainian are
// separate chunks that load only for those who use them. The first render waits for the saved
// language (`i18nReady`, main.jsx), so there is no flash of untranslated text; a language switch
// shows the new texts once its chunk is loaded.
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '../locales/en.json'

// Translations loaded on demand
const LOADERS = {
  pl: () => import('../locales/pl.json'),
  uk: () => import('../locales/uk.json'),
}

// i18next backend that reads the chunks above
const lazyLocales = {
  type: 'backend',
  init() {},
  read(language, namespace, callback) {
    const load = LOADERS[language]
    if (!load) {
      callback(null, language === 'en' ? en : {})
      return
    }
    load().then(
      (module) => callback(null, module.default),
      (error) => callback(error, null)
    )
  },
}

const STORAGE_KEY = 'lang'
export const DEFAULT_LANGUAGE = 'en'

// `label` is what the switcher shows; `name` is the language's own name for screen readers
export const LANGUAGES = [
  { code: 'en', label: 'EN', name: 'English' },
  { code: 'pl', label: 'PL', name: 'Polski' },
  { code: 'uk', label: 'UA', name: 'Українська' },
]

const SUPPORTED = LANGUAGES.map((language) => language.code)

// Saved language if it is one of ours, otherwise English
function readSavedLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return SUPPORTED.includes(saved) ? saved : DEFAULT_LANGUAGE
  } catch {
    return DEFAULT_LANGUAGE
  }
}

// Resolves when the saved language is ready to render
export const i18nReady = i18n
  .use(lazyLocales)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
    },
    // English comes with the bundle, the other languages from the backend above
    partialBundledLanguages: true,
    lng: readSavedLanguage(),
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: SUPPORTED,
    // React already escapes rendered strings
    interpolation: { escapeValue: false },
  })
  .then(
    () => {
      document.documentElement.lang = i18n.resolvedLanguage ?? DEFAULT_LANGUAGE
    },
    () => {
      // The language chunk failed (offline): render anyway, the English fallback fills in
    }
  )

i18n.on('languageChanged', (language) => {
  document.documentElement.lang = language
  try {
    localStorage.setItem(STORAGE_KEY, language)
  } catch {
    // Storage is unavailable: the choice lasts until the page is reloaded
  }
})

export default i18n
