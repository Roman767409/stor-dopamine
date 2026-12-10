// Date field with a calendar in the design style (replaces <input type="date">, whose calendar
// is the browser's own). The value goes in and out as "YYYY-MM-DD" ('' = empty), like the
// native input, so the requests to the backend do not change.
//
// - Trigger: a pill field with the date in the UI language (dd.mm.yyyy for uk / pl, the
//   en-GB order for en), a clear button and a calendar icon on the right.
// - Panel: glass, Overlay S, radius 16, 8px under the field (over it when there is no room
//   below; kept inside the screen on phones). Month title in Unbounded with previous / next
//   buttons, weekday names (the week starts on Monday for uk / pl, on Sunday for en), round
//   day cells: today with a thin accent ring, the chosen day a jelly pill, days of the other
//   months dimmed, days outside min / max disabled. With a pair of fields (rangeStart /
//   rangeEnd) the days between the two dates are tinted accent/soft. "Clear" and "Today" below.
// - Keyboard (WAI-ARIA date picker dialog): arrows move by a day / week, PageUp / PageDown by a
//   month (with Shift by a year), Home / End to the start / end of the week, Enter or Space
//   choose, Escape closes and returns the focus to the field. A click outside closes.
// - `error` shows the message 6px under the field (as FormField) and marks it invalid; a pair of
//   fields with one shared message passes `invalid` and `describedBy` (the message id) instead.
import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getLocale } from '../../utils/format'
import Button from './Button'
import IconButton from './IconButton'
import { IconCalendar, IconChevronLeft, IconChevronRight, IconClose } from './icons'

const DAY_MS = 86400000
const PANEL_WIDTH = 320
// Height of the panel (6 weeks), to decide whether it fits under the field
const PANEL_HEIGHT = 400
// Space kept between the panel and the screen edge
const SCREEN_EDGE = 8

// ---------- "YYYY-MM-DD" helpers (UTC arithmetic: no time zone shifts) ----------
function toUtc(iso) {
  const [year, month, day] = iso.split('-').map(Number)
  return Date.UTC(year, month - 1, day)
}

function fromUtc(ms) {
  return new Date(ms).toISOString().slice(0, 10)
}

function isIsoDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(toUtc(value))
}

function addDays(iso, days) {
  return fromUtc(toUtc(iso) + days * DAY_MS)
}

// Same day in another month, or its last day when the month is shorter
function addMonths(iso, months) {
  const [year, month, day] = iso.split('-').map(Number)
  const first = new Date(Date.UTC(year, month - 1 + months, 1))
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  first.setUTCDate(Math.min(day, last))
  return fromUtc(first.getTime())
}

function monthStart(iso) {
  return `${iso.slice(0, 7)}-01`
}

// Today in the user's time zone
function localToday() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function clampDate(iso, min, max) {
  if (min && iso < min) return min
  if (max && iso > max) return max
  return iso
}

// 0 = Sunday ... 6 = Saturday
function weekdayOf(iso) {
  return new Date(toUtc(iso)).getUTCDay()
}

function capitalize(text) {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1)
}

function DatePicker({
  id,
  label,
  hideLabel = false,
  value = '',
  onChange,
  min,
  max,
  rangeStart,
  rangeEnd,
  error = '',
  invalid = false,
  describedBy,
  placeholder,
  clearable = true,
  disabled = false,
  className = '',
}) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage
  const locale = getLocale()
  const autoId = useId()
  const baseId = id ?? autoId
  const ids = {
    label: `${baseId}-label`,
    value: `${baseId}-value`,
    panel: `${baseId}-panel`,
    title: `${baseId}-title`,
    error: `${baseId}-error`,
  }

  const [isOpen, setIsOpen] = useState(false)
  // Day with the keyboard focus while the panel is open; its month is the one shown
  const [focusDate, setFocusDate] = useState(null)
  const [placement, setPlacement] = useState({ left: 0, width: PANEL_WIDTH, above: false })
  const rootRef = useRef(null)
  const anchorRef = useRef(null)
  const triggerRef = useRef(null)
  const gridRef = useRef(null)
  // Move the focus into the grid after the next render (opening, keyboard moves)
  const focusDayRef = useRef(false)

  const hasValue = isIsoDate(value)
  // Invalid look: own message, or a message shared by a pair of fields (invalid + describedBy)
  const isInvalid = Boolean(error) || invalid
  const describedByIds = [error ? ids.error : null, describedBy].filter(Boolean).join(' ') || undefined
  const weekStart = language === 'en' ? 0 : 1
  const fieldFormat = new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' })
  const fullFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'UTC' })
  const monthFormat = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' })
  const shortDay = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' })
  const longDay = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' })
  const today = localToday()
  const isAllowed = (iso) => !(min && iso < min) && !(max && iso > max)

  function open() {
    if (disabled) return
    const rect = anchorRef.current.getBoundingClientRect()
    const width = Math.min(PANEL_WIDTH, window.innerWidth - 2 * SCREEN_EDGE)
    // Left edge of the panel relative to the field, kept inside the screen
    let left = 0
    if (rect.left + width > window.innerWidth - SCREEN_EDGE) left = window.innerWidth - SCREEN_EDGE - width - rect.left
    if (rect.left + left < SCREEN_EDGE) left = SCREEN_EDGE - rect.left
    const below = window.innerHeight - rect.bottom
    setPlacement({ left, width, above: below < PANEL_HEIGHT && rect.top > below })
    setFocusDate(clampDate(hasValue ? value : today, min, max))
    focusDayRef.current = true
    setIsOpen(true)
  }

  function close(returnFocus = false) {
    setIsOpen(false)
    if (returnFocus) triggerRef.current?.focus()
  }

  function choose(iso) {
    if (!isAllowed(iso)) return
    if (iso !== value) onChange?.(iso)
    close(true)
  }

  function clear() {
    if (value) onChange?.('')
  }

  // A panel that does not fit on the screen on either side scrolls into view when it opens
  useEffect(() => {
    if (isOpen) document.getElementById(ids.panel)?.scrollIntoView({ block: 'nearest' })
  }, [isOpen, ids.panel])

  // Keyboard focus follows the focused day after opening and keyboard moves
  useEffect(() => {
    if (!isOpen || !focusDayRef.current) return
    focusDayRef.current = false
    gridRef.current?.querySelector(`[data-date="${focusDate}"]`)?.focus()
  }, [isOpen, focusDate])

  // A click outside the field and the panel closes it
  useEffect(() => {
    if (!isOpen) return undefined
    function handlePointerDown(event) {
      if (!rootRef.current?.contains(event.target)) setIsOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [isOpen])

  // The focus left the field and the panel (Tab out): close
  function handleBlur(event) {
    if (isOpen && event.relatedTarget && !rootRef.current?.contains(event.relatedTarget)) setIsOpen(false)
  }

  function moveFocus(iso) {
    focusDayRef.current = true
    setFocusDate(clampDate(iso, min, max))
  }

  function handleGridKeyDown(event) {
    const offset = (weekdayOf(focusDate) - weekStart + 7) % 7
    const moves = {
      ArrowLeft: () => addDays(focusDate, -1),
      ArrowRight: () => addDays(focusDate, 1),
      ArrowUp: () => addDays(focusDate, -7),
      ArrowDown: () => addDays(focusDate, 7),
      PageUp: () => addMonths(focusDate, event.shiftKey ? -12 : -1),
      PageDown: () => addMonths(focusDate, event.shiftKey ? 12 : 1),
      Home: () => addDays(focusDate, -offset),
      End: () => addDays(focusDate, 6 - offset),
    }
    if (moves[event.key]) {
      event.preventDefault()
      moveFocus(moves[event.key]())
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      choose(focusDate)
    }
  }

  function handlePanelKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault()
      // Only the calendar closes, not a dialog around it
      event.stopPropagation()
      close(true)
    }
  }

  // Previous / next month from the header buttons: the focus stays on the button
  function showMonth(step) {
    setFocusDate((current) => clampDate(addMonths(current, step), min, max))
  }

  // ---------- Grid of the shown month: always 6 weeks ----------
  const shown = monthStart(focusDate ?? (hasValue ? value : today))
  const gridStart = addDays(shown, -((weekdayOf(shown) - weekStart + 7) % 7))
  const days = Array.from({ length: 42 }, (_, index) => addDays(gridStart, index))
  const weeks = Array.from({ length: 6 }, (_, index) => days.slice(index * 7, index * 7 + 7))
  const title = `${capitalize(monthFormat.format(new Date(toUtc(shown))))} ${shown.slice(0, 4)}`

  // The tinted range of a "From – To" pair: this value and the other field's date
  let range = null
  if (hasValue && isIsoDate(rangeStart) && rangeStart <= value) range = { from: rangeStart, to: value, partner: rangeStart }
  if (hasValue && isIsoDate(rangeEnd) && value <= rangeEnd) range = { from: value, to: rangeEnd, partner: rangeEnd }

  function cellClass(iso) {
    if (!range || range.from === range.to) return ''
    if (iso === range.from) return 'is-range-start'
    if (iso === range.to) return 'is-range-end'
    return iso > range.from && iso < range.to ? 'is-in-range' : ''
  }

  const prevDisabled = Boolean(min) && addDays(shown, -1) < min
  const nextDisabled = Boolean(max) && addMonths(shown, 1) > max

  return (
    <div ref={rootRef} className={`flex flex-col ${className}`} onBlur={handleBlur}>
      {label && (
        <span id={ids.label} className={hideLabel ? 'sr-only' : `field-label mb-1.5 ${isInvalid ? 'is-invalid' : ''}`}>
          {label}
        </span>
      )}
      <div ref={anchorRef} className="relative">
        <div className={`field-pill date-field ${isInvalid ? 'is-invalid' : ''}`}>
          <button
            ref={triggerRef}
            type="button"
            id={`${baseId}-trigger`}
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            aria-controls={isOpen ? ids.panel : undefined}
            aria-labelledby={label ? `${ids.label} ${ids.value}` : ids.value}
            aria-invalid={isInvalid ? 'true' : undefined}
            aria-describedby={describedByIds}
            disabled={disabled}
            onClick={() => (isOpen ? close() : open())}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown' && !isOpen) {
                event.preventDefault()
                open()
              }
            }}
            className="date-trigger"
          >
            <span id={ids.value} className={hasValue ? '' : 'text-secondary'}>
              {hasValue ? fieldFormat.format(new Date(toUtc(value))) : (placeholder ?? t('datePicker.placeholder'))}
            </span>
          </button>
          {clearable && hasValue && !disabled && (
            <button
              type="button"
              className="ghost-close date-clear"
              aria-label={label ? t('datePicker.clearField', { field: label }) : t('datePicker.clear')}
              onClick={() => {
                clear()
                triggerRef.current?.focus()
              }}
            >
              <IconClose />
            </button>
          )}
          {/* Mouse shortcut to the same trigger; keyboard and screen readers use the button */}
          <span className="date-icon" aria-hidden="true" onClick={() => !disabled && (isOpen ? close() : open())}>
            <IconCalendar />
          </span>
        </div>

        {isOpen && (
          <div
            id={ids.panel}
            role="dialog"
            aria-modal="false"
            aria-label={label ? t('datePicker.dialogFor', { field: label }) : t('datePicker.dialog')}
            className={`date-panel glass glass-overlay ${placement.above ? 'is-above' : 'is-below'}`}
            style={{ left: placement.left, width: placement.width }}
            onKeyDown={handlePanelKeyDown}
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <IconButton
                label={t('datePicker.previousMonth')}
                icon={<IconChevronLeft />}
                onClick={() => showMonth(-1)}
                disabled={prevDisabled}
              />
              <p id={ids.title} className="font-heading text-[16px] leading-6 font-bold" aria-live="polite">
                {title}
              </p>
              <IconButton
                label={t('datePicker.nextMonth')}
                icon={<IconChevronRight />}
                onClick={() => showMonth(1)}
                disabled={nextDisabled}
              />
            </div>

            <table ref={gridRef} role="grid" aria-labelledby={ids.title} className="date-grid" onKeyDown={handleGridKeyDown}>
              <thead>
                <tr>
                  {weeks[0].map((iso) => (
                    <th key={iso} scope="col" abbr={longDay.format(new Date(toUtc(iso)))}>
                      {shortDay.format(new Date(toUtc(iso)))}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {weeks.map((week) => (
                  <tr key={week[0]}>
                    {week.map((iso) => {
                      const selected = hasValue && iso === value
                      const classes = [
                        'date-day',
                        iso.slice(0, 7) !== shown.slice(0, 7) ? 'is-outside' : '',
                        iso === today ? 'is-today' : '',
                        selected ? 'is-selected' : '',
                        range && iso === range.partner ? 'is-range-edge' : '',
                      ]
                      return (
                        <td key={iso} role="gridcell" aria-selected={selected} className={cellClass(iso)}>
                          <button
                            type="button"
                            data-date={iso}
                            tabIndex={iso === focusDate ? 0 : -1}
                            disabled={!isAllowed(iso)}
                            aria-label={fullFormat.format(new Date(toUtc(iso)))}
                            aria-current={iso === today ? 'date' : undefined}
                            className={classes.filter(Boolean).join(' ')}
                            onClick={() => choose(iso)}
                          >
                            {Number(iso.slice(8))}
                          </button>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-3 flex justify-between gap-3">
              <Button
                variant="secondary"
                size="s"
                disabled={!hasValue}
                onClick={() => {
                  clear()
                  close(true)
                }}
              >
                {t('datePicker.clear')}
              </Button>
              <Button variant="secondary" size="s" disabled={!isAllowed(today)} onClick={() => choose(today)}>
                {t('datePicker.today')}
              </Button>
            </div>
          </div>
        )}
      </div>
      {error && (
        <p id={ids.error} role="alert" className="field-error mt-1.5 px-5">
          {error}
        </p>
      )}
    </div>
  )
}

export default DatePicker
