// DopaBot: floating chat assistant backed by POST /api/chat. The backend answers with
// Gemini (mode "ai") or with its rule-based bot (mode "rules"); each bot reply shows which.
// The conversation lives only in component state and is lost on page reload; the last
// HISTORY_SIZE messages are sent with every request so the AI mode keeps the context.
// Interface texts follow the UI language. The bot answers in the language of the message
// (English, Polish or Ukrainian); for a neutral message it uses the UI language sent as `lang`.
import { Fragment, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import axios from 'axios'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import api from '../api'
import { useAuth } from '../context/AuthContext'
import Button from './ui/Button'
import { IconChat, IconClose } from './ui/icons'

// Limits of POST /api/chat: message and history texts up to 500 characters, 6 history items.
// The input itself is not cut at the limit: a longer text shows the "too long" state
// (red field and counter, Send disabled) instead of losing the pasted end silently.
const MAX_LENGTH = 500
const HISTORY_SIZE = 6
const COUNTER_THRESHOLD = 50
// The backend itself waits for the model up to ~8 s, then answers with the rules
const REQUEST_TIMEOUT_MS = 15000

// Caption under a bot reply: who answered
const MODE_KEYS = {
  ai: 'chat.mode.ai',
  rules: 'chat.mode.rules',
}

// Starting quick replies: the button sends exactly the text it shows, in the UI language
const INITIAL_SUGGESTIONS = [
  { labelKey: 'chat.suggestions.balance' },
  { labelKey: 'chat.suggestions.parcel' },
  { labelKey: 'chat.suggestions.tip' },
]

// Translation keys of the error kinds
const ERROR_KEYS = {
  auth: 'chat.errors.auth',
  validation: 'chat.errors.validation',
  timeout: 'chat.errors.timeout',
  retry: 'chat.errors.retry',
}

// Error kinds that offer the Retry button
const RETRYABLE = new Set(['timeout', 'retry'])

// The visible part of the layout viewport from window.visualViewport, as "top bottom height"
// in px: top/bottom are the hidden parts (e.g. the on-screen keyboard). A string keeps the
// snapshot stable for useSyncExternalStore. Empty without the API or while pinch-zoomed.
function subscribeViewport(callback) {
  const viewport = window.visualViewport
  window.addEventListener('resize', callback)
  viewport?.addEventListener('resize', callback)
  viewport?.addEventListener('scroll', callback)
  return () => {
    window.removeEventListener('resize', callback)
    viewport?.removeEventListener('resize', callback)
    viewport?.removeEventListener('scroll', callback)
  }
}

function viewportSnapshot() {
  const viewport = window.visualViewport
  if (!viewport || viewport.scale > 1.01) return ''
  const top = Math.max(0, Math.round(viewport.offsetTop))
  const bottom = Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop))
  return `${top} ${bottom} ${Math.round(viewport.height)}`
}

// CSS variables for .chat-panel and .chat-toggle (see index.css)
function viewportStyle(snapshot) {
  if (!snapshot) return undefined
  const [top, bottom, height] = snapshot.split(' ')
  return { '--vv-top': `${top}px`, '--vv-bottom': `${bottom}px`, '--vv-height': `${height}px` }
}

// The greeting text is not stored: it is translated on every render, so it follows the language
function greetingMessage() {
  return { id: 0, from: 'bot', isGreeting: true, suggestions: INITIAL_SUGGESTIONS }
}

// Maps a failed request to one of the error kinds.
// 401 reaches here only after api.js failed to refresh the tokens.
function errorKind(error) {
  // With clarifyTimeoutError axios reports its own timeout as ETIMEDOUT
  if (error?.code === 'ETIMEDOUT') return 'timeout'
  const status = error?.response?.status
  if (status === 401) return 'auth'
  if (status === 422) return 'validation'
  return 'retry'
}

// The first `max` characters, counting emoji as one (the backend counts code points)
function truncate(text, max) {
  const chars = Array.from(text)
  return chars.length > max ? chars.slice(0, max).join('') : text
}

// The last HISTORY_SIZE messages of the conversation in the API format. The greeting is
// UI text, not part of the conversation; long bot replies (AI answers go up to 800
// characters) are cut to the backend's 500-character limit.
function buildHistory(messages) {
  return messages
    .filter((message) => !message.isGreeting && message.text?.trim())
    .slice(-HISTORY_SIZE)
    .map((message) => ({
      role: message.from === 'user' ? 'user' : 'bot',
      text: truncate(message.text.trim(), MAX_LENGTH).trim(),
    }))
}

function ChatWidget() {
  const { t, i18n } = useTranslation()
  const { user, isLoading } = useAuth()
  const userId = user?.id ?? null
  const [isOpen, setIsOpen] = useState(false)
  const [isTyping, setIsTyping] = useState(false)
  // { kind: 'auth' | 'validation' | 'retry', text: message to resend on Retry }
  const [error, setError] = useState(null)
  const [messages, setMessages] = useState(() => [greetingMessage()])
  const [draft, setDraft] = useState('')
  // Last signed-in user the conversation belongs to
  const [chatOwner, setChatOwner] = useState(userId)
  const nextIdRef = useRef(1)
  // Synchronous double-submit guard: state updates are async, a ref is not
  const sendingRef = useRef(false)
  const abortRef = useRef(null)
  const refocusRef = useRef(false)
  const panelRef = useRef(null)
  // Keeps the window and its input above the on-screen keyboard
  const viewport = viewportStyle(useSyncExternalStore(subscribeViewport, viewportSnapshot, () => ''))
  const listRef = useRef(null)
  const inputRef = useRef(null)
  const toggleRef = useRef(null)

  // Another user signed in: start a fresh conversation (adjusting state during render).
  // On logout the history stays visible, but the input is replaced by a login prompt.
  if (userId && userId !== chatOwner) {
    setChatOwner(userId)
    setMessages([greetingMessage()])
    setError(null)
    setIsTyping(false)
    setDraft('')
  }

  // Drop a reply that belongs to the previous user
  useEffect(() => {
    return () => abortRef.current?.abort()
  }, [userId])

  // Keep the newest message in view
  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [messages, isTyping, error, isOpen])

  // Move keyboard focus into the window when it opens
  useEffect(() => {
    if (isOpen) panelRef.current?.focus()
  }, [isOpen])

  // Give the focus back to the input after a reply (it was disabled while waiting)
  useEffect(() => {
    if (!isTyping && refocusRef.current) {
      refocusRef.current = false
      inputRef.current?.focus()
    }
  }, [isTyping])

  function addMessage(message) {
    const id = nextIdRef.current
    nextIdRef.current += 1
    setMessages((prev) => [...prev, { id, ...message }])
  }

  function closeChat() {
    setIsOpen(false)
    toggleRef.current?.focus()
  }

  // Sends the text to the API; `isRetry` resends without adding the user bubble again
  async function send(text, { isRetry = false } = {}) {
    const trimmed = text.trim()
    if (!trimmed || trimmed.length > MAX_LENGTH || !user || sendingRef.current) return
    sendingRef.current = true

    // Earlier messages only: on Retry the last one is the unanswered message being resent
    const earlier =
      isRetry && messages.at(-1)?.from === 'user' ? messages.slice(0, -1) : messages
    const history = buildHistory(earlier)

    if (!isRetry) {
      addMessage({ from: 'user', text: trimmed })
      setDraft('')
    }
    setError(null)
    setIsTyping(true)

    const controller = new AbortController()
    abortRef.current = controller
    try {
      const { data } = await api.post(
        '/api/chat',
        // lang: the UI language, used by the bot only when the message is neutral ("ok")
        { message: trimmed, lang: i18n.resolvedLanguage, history },
        {
          signal: controller.signal,
          timeout: REQUEST_TIMEOUT_MS,
          transitional: { clarifyTimeoutError: true },
        }
      )
      // Suggestions from the bot are already in the reply's language
      const suggestions = Array.isArray(data.suggestions)
        ? data.suggestions.slice(0, 3).map((suggestion) => ({ label: suggestion }))
        : []
      addMessage({ from: 'bot', text: data.reply, mode: data.mode, suggestions })
    } catch (requestError) {
      // Cancelled because the user changed or the widget unmounted: nothing to show
      if (axios.isCancel(requestError)) return
      setError({ kind: errorKind(requestError), text: trimmed })
    } finally {
      if (abortRef.current === controller) abortRef.current = null
      sendingRef.current = false
      // Refocus only after a real answer, not after a cancelled request
      refocusRef.current = !controller.signal.aborted
      setIsTyping(false)
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    send(draft)
  }

  const lastBotIndex = messages.findLastIndex((message) => message.from === 'bot')
  const remaining = MAX_LENGTH - draft.length
  const isTooLong = remaining < 0
  // Near the limit: "N characters left"; over it: the "too long" message
  const counterHint = isTooLong
    ? t('chat.tooLong', { max: MAX_LENGTH })
    : remaining < COUNTER_THRESHOLD
      ? t('chat.charactersLeft', { count: remaining })
      : ''

  return (
    <>
      {isOpen && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label={t('chat.dialogLabel')}
          tabIndex={-1}
          onKeyDown={(event) => {
            if (event.key === 'Escape') closeChat()
          }}
          style={viewport}
          // Size and position: .chat-panel in index.css (limited by the visible screen height).
          // Glass + Shadow/Overlay M (DESIGN.md, screenshots 52-54).
          className="chat-panel z-50 flex flex-col overflow-hidden glass glass-overlay rounded-3xl shadow-overlay-m outline-none"
        >
          <div className="shrink-0 flex items-center justify-between gap-3 border-b border-input/30 px-5 py-3.5">
            <div className="flex items-center gap-3">
              <span className="chat-status-dot shrink-0" aria-hidden="true" />
              <div>
                <h2 className="text-label-title font-bold">DopaBot</h2>
                <p className="text-micro text-secondary">{t('chat.status')}</p>
              </div>
            </div>
            <button type="button" aria-label={t('chat.close')} onClick={closeChat} className="ghost-close">
              <IconClose />
            </button>
          </div>

          <div
            ref={listRef}
            aria-live="polite"
            aria-label={t('chat.messages')}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4 flex flex-col gap-3"
          >
            {messages.map((message, index) => (
              <Fragment key={message.id}>
                <p className={`chat-bubble ${message.from === 'user' ? 'chat-bubble-user' : 'chat-bubble-bot glass'}`}>
                  {message.isGreeting ? t('chat.greeting') : message.text}
                </p>

                {message.from === 'bot' && MODE_KEYS[message.mode] && (
                  <p className="-mt-2 self-start px-1 text-micro text-secondary">{t(MODE_KEYS[message.mode])}</p>
                )}

                {/* Quick replies only under the latest bot answer */}
                {index === lastBotIndex && user && message.suggestions?.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {message.suggestions.map((suggestion) => {
                      const label = suggestion.labelKey ? t(suggestion.labelKey) : suggestion.label
                      return (
                        <button
                          key={label}
                          type="button"
                          aria-label={t('chat.ask', { text: label })}
                          onClick={() => send(label)}
                          disabled={isTyping}
                          className="chip-outline"
                        >
                          {label}
                        </button>
                      )
                    })}
                  </div>
                )}
              </Fragment>
            ))}

            {isTyping && (
              <p role="status" className="chat-bubble chat-bubble-bot glass text-secondary motion-safe:animate-pulse">
                {t('chat.typing')}
              </p>
            )}

            {error && (
              <div role="alert" className="flex flex-col items-start gap-2 rounded-2xl bg-error-soft p-3 text-body-s text-error">
                <p>{t(ERROR_KEYS[error.kind], { max: MAX_LENGTH })}</p>
                {RETRYABLE.has(error.kind) && user && (
                  <Button
                    variant="secondary"
                    size="s"
                    aria-label={t('chat.retryLabel')}
                    onClick={() => send(error.text, { isRetry: true })}
                    disabled={isTyping}
                  >
                    {t('chat.retry')}
                  </Button>
                )}
              </div>
            )}
          </div>

          <div className="shrink-0 border-t border-input/30 p-3">
            {user ? (
              <form onSubmit={handleSubmit} className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <label htmlFor="chat-input" className="sr-only">
                    {t('chat.message')}
                  </label>
                  <div className={`field-pill flex-1 min-w-0 px-4 ${isTooLong ? 'is-invalid' : ''}`}>
                    <input
                      ref={inputRef}
                      id="chat-input"
                      type="text"
                      autoComplete="off"
                      placeholder={t('chat.placeholder')}
                      aria-invalid={isTooLong ? 'true' : undefined}
                      aria-describedby={counterHint ? 'chat-counter' : undefined}
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      disabled={isTyping}
                    />
                  </div>
                  <button
                    type="submit"
                    aria-label={t('chat.sendLabel')}
                    disabled={!draft.trim() || isTyping || isTooLong}
                    className="btn btn-accent btn-s min-h-11 shrink-0"
                  >
                    {t('chat.send')}
                  </button>
                </div>
                <div className="flex items-start gap-2 px-3 text-micro text-secondary">
                  {counterHint && (
                    <p id="chat-counter" className={isTooLong ? 'text-error' : ''}>
                      {counterHint}
                    </p>
                  )}
                  {/* Announced once when the text goes over the limit */}
                  <span className="sr-only" aria-live="polite">
                    {isTooLong ? t('chat.tooLong', { max: MAX_LENGTH }) : ''}
                  </span>
                  {/* Always visible; screen readers get the hint above instead */}
                  <span aria-hidden="true" className={`ml-auto shrink-0 tabular-nums ${isTooLong ? 'font-bold text-error' : ''}`}>
                    {draft.length}/{MAX_LENGTH}
                  </span>
                </div>
              </form>
            ) : (
              !isLoading && (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-body-s text-secondary">{t('chat.loginPrompt')}</p>
                  <Button as={Link} to="/login" size="s" onClick={() => setIsOpen(false)} className="shrink-0">
                    {t('common.logIn')}
                  </Button>
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* Launcher: 52px glass circle; shows a cross while the window is open */}
      <button
        ref={toggleRef}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? t('chat.closeToggle') : t('chat.open')}
        aria-expanded={isOpen}
        style={viewport}
        className="chat-toggle icon-btn chat-launcher glass-overlay z-50"
      >
        {isOpen ? <IconClose /> : <IconChat />}
      </button>
    </>
  )
}

export default ChatWidget
