// Password field with an eye button that shows or hides the typed text.
// `className` styles the input itself, so the field keeps the look of the page it is used on.
import { useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { focusRing } from '../utils/styles'

function EyeIcon({ crossed }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-4 h-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z" />
      <circle cx="12" cy="12" r="3" />
      {crossed && <path d="M4 4l16 16" />}
    </svg>
  )
}

function PasswordInput({ className = '', ...inputProps }) {
  const { t } = useTranslation()
  const [isVisible, setIsVisible] = useState(false)
  const inputRef = useRef(null)
  // Caret position to restore after the type changes: the browser may reset it
  const selectionRef = useRef(null)

  useLayoutEffect(() => {
    if (!selectionRef.current) return
    inputRef.current.setSelectionRange(...selectionRef.current)
    selectionRef.current = null
  }, [isVisible])

  function handleToggle(event) {
    const input = inputRef.current
    selectionRef.current = [input.selectionStart, input.selectionEnd, input.selectionDirection]
    setIsVisible(!isVisible)
    // detail is 0 for Enter and Space: a keyboard user stays on the button and can press it again
    if (event.detail > 0) input.focus()
  }

  return (
    <div className="relative">
      {/* The text may be visible, so the browser must not spell-check or capitalize it.
          Edge has its own eye (::-ms-reveal), hidden here so there is only one. */}
      <input
        {...inputProps}
        ref={inputRef}
        type={isVisible ? 'text' : 'password'}
        spellCheck={false}
        autoCapitalize="none"
        autoCorrect="off"
        className={`block w-full pr-9 [&::-ms-reveal]:hidden ${className}`}
      />
      <button
        type="button"
        aria-label={isVisible ? t('auth.hidePassword') : t('auth.showPassword')}
        aria-pressed={isVisible}
        // Keeps the focus (and the phone keyboard) in the field while the button is pressed
        onMouseDown={(event) => event.preventDefault()}
        onClick={handleToggle}
        className={`absolute inset-y-0 right-0 w-8 flex items-center justify-center rounded text-gray-600 hover:text-gray-900 ${focusRing}`}
      >
        <EyeIcon crossed={isVisible} />
      </button>
    </div>
  )
}

export default PasswordInput
