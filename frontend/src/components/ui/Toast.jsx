// Toast notices (DESIGN.md, "Тости"): info, success, error. Glass + Overlay S, radius 16,
// top right under the header, 12px apart. Info and success hide after their duration (4s);
// the timer pauses while the pointer or the keyboard focus is on the toast. Error toasts
// stay until closed. The list is a polite live region, so new toasts are read out.
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconAlert, IconCheck, IconClose, IconInfo } from './icons'

const ICONS = { info: IconInfo, success: IconCheck, error: IconAlert }

// The toast itself, without timing (also used as a static sample on /dev/ui)
export function ToastCard({ type = 'info', message, onClose, className = '' }) {
  const { t } = useTranslation()
  const TypeIcon = ICONS[type] ?? IconInfo
  return (
    <div className={`toast toast-${type} glass glass-overlay ${className}`}>
      <span className="toast-icon">
        <TypeIcon />
      </span>
      <p className="min-w-0 flex-1 break-words">{message}</p>
      {onClose && (
        <button type="button" className="toast-close" aria-label={t('common.close')} onClick={onClose}>
          <IconClose />
        </button>
      )}
    </div>
  )
}

function ToastItem({ toast, onDismiss }) {
  const [isPaused, setIsPaused] = useState(false)
  // Time left before hiding; reduced each time the timer is paused
  const remainingRef = useRef(toast.duration)

  useEffect(() => {
    if (!toast.duration || isPaused) return
    const startedAt = Date.now()
    const timer = setTimeout(() => onDismiss(toast.id), remainingRef.current)
    return () => {
      clearTimeout(timer)
      remainingRef.current -= Date.now() - startedAt
    }
  }, [toast.id, toast.duration, isPaused, onDismiss])

  return (
    <li
      className="pointer-events-auto"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsPaused(false)
      }}
    >
      <ToastCard type={toast.type} message={toast.message} onClose={() => onDismiss(toast.id)} />
    </li>
  )
}

// Always rendered (also when empty), so screen readers know the live region before a toast comes
export function ToastViewport({ toasts, onDismiss }) {
  const { t } = useTranslation()
  return (
    <div className="toast-viewport">
      <ol aria-live="polite" aria-label={t('common.notifications')} className="flex flex-col gap-3">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
        ))}
      </ol>
    </div>
  )
}

export default ToastCard
