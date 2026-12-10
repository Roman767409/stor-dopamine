// Base modal dialog: glass panel with Shadow/Overlay L over the overlay/scrim backdrop
// (DESIGN.md, "Випадаючі списки й оверлеї"). Closes on Esc and on a click outside the panel.
// Tab and Shift+Tab stay inside the dialog while it is open. The × in the header closes it too.
import { useEffect, useId, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { IconClose } from './ui/icons'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

// Keeps keyboard focus inside `panel`: Tab on the last control goes to the first one
// and Shift+Tab on the first one (or on the panel itself) goes to the last one
function trapFocus(event, panel) {
  if (!panel) return
  const controls = [...panel.querySelectorAll(FOCUSABLE)]
  if (controls.length === 0) {
    event.preventDefault()
    panel.focus()
    return
  }
  const first = controls[0]
  const last = controls[controls.length - 1]
  const active = document.activeElement
  if (event.shiftKey && (active === first || active === panel || !panel.contains(active))) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && (active === last || !panel.contains(active))) {
    event.preventDefault()
    first.focus()
  }
}

function Modal({ title, onClose, children }) {
  const { t } = useTranslation()
  const titleId = useId()
  const panelRef = useRef(null)
  const onCloseRef = useRef(onClose)

  // Keep the latest onClose without re-subscribing the key listener
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    const previouslyFocused = document.activeElement
    panelRef.current?.focus()

    function handleKeyDown(event) {
      if (event.key === 'Escape') onCloseRef.current()
      else if (event.key === 'Tab') trapFocus(event, panelRef.current)
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      previouslyFocused?.focus?.()
    }
  }, [])

  // z-[60]: the modal dialog also covers the chat window and its button (z-50).
  // The panel keeps the glass edge; the inner block scrolls when the content is too tall.
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-scrim p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="glass glass-overlay flex w-full max-w-md max-h-full flex-col rounded-[32px] shadow-overlay-l outline-none"
      >
        <div className="min-h-0 overflow-y-auto overscroll-contain p-6 sm:p-8">
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 id={titleId} className="text-modal">
              {title}
            </h2>
            <button type="button" onClick={onClose} aria-label={t('common.close')} className="ghost-close -mr-2 mt-0.5 h-9 w-9">
              <IconClose />
            </button>
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}

export default Modal
