import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
// Translations: the first render waits for the saved language (no flash of untranslated text)
import { i18nReady } from './i18n'
import App from './App.jsx'

i18nReady.then(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
