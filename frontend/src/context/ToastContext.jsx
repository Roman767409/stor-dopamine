// Toast notices for the whole app (view: components/ui/Toast.jsx).
//   const toast = useToast()
//   toast.success(text)                       // hides after 4s
//   toast.error(text)                         // stays until closed
//   toast.info(text, { duration: 8000 })      // custom time; duration: null keeps it
//   toast.dismiss(id)                         // every call above returns the id
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { ToastViewport } from '../components/ui/Toast'

const AUTO_HIDE_MS = 4000
// Older toasts leave when there are more than this
const MAX_TOASTS = 5

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const nextIdRef = useRef(1)

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((toast) => toast.id !== id))
  }, [])

  const show = useCallback((type, message, options = {}) => {
    const id = nextIdRef.current
    nextIdRef.current += 1
    const duration = options.duration !== undefined ? options.duration : type === 'error' ? null : AUTO_HIDE_MS
    setToasts((list) => [...list, { id, type, message, duration }].slice(-MAX_TOASTS))
    return id
  }, [])

  const value = useMemo(
    () => ({
      show,
      info: (message, options) => show('info', message, options),
      success: (message, options) => show('success', message, options),
      error: (message, options) => show('error', message, options),
      dismiss,
    }),
    [show, dismiss],
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  )
}

// The hook lives next to the provider, like useAuth
// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToast must be used inside <ToastProvider>')
  }
  return context
}
