// Password field with an eye button that shows or hides the typed text. The eye is closed
// while the password is hidden and open while it is shown (DESIGN.md, "Поля вводу").
// `className` styles the input itself, so the field keeps the look of the page it is used on;
// without it the input is the design's underline field.
import { useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { focusRing, inputClass } from '../utils/styles'
import { IconEye, IconEyeClosed } from './ui/icons'

function PasswordInput({ className = inputClass, ...inputProps }) {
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
        className={`block w-full pr-10 [&::-ms-reveal]:hidden ${className}`}
      />
      <button
        type="button"
        aria-label={isVisible ? t('auth.hidePassword') : t('auth.showPassword')}
        aria-pressed={isVisible}
        // Keeps the focus (and the phone keyboard) in the field while the button is pressed
        onMouseDown={(event) => event.preventDefault()}
        onClick={handleToggle}
        className={`absolute inset-y-0 right-0 w-9 flex items-center justify-center rounded-md text-secondary hover:text-primary ${focusRing}`}
      >
        {isVisible ? <IconEye /> : <IconEyeClosed />}
      </button>
    </div>
  )
}

export default PasswordInput
