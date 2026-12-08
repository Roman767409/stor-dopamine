// Calendar periods of the admin analytics. Dates are "YYYY-MM-DD" in UTC, like the
// backend, so "today" is the UTC day (it may differ from the local day near midnight).

export const PRESET_DAYS = [7, 30, 90]
export const DEFAULT_DAYS = 30
// Backend limit (app/services/analytics_rules.py MAX_PERIOD_DAYS)
export const MAX_PERIOD_DAYS = 365
const DAY_MS = 24 * 60 * 60 * 1000

export function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

// "2026-12-08" + 1 -> "2026-12-09"
export function shiftIso(iso, days) {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

// Number of days from `from` to `to`, both included
export function periodDays(from, to) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS) + 1
}

// The last `days` days, today included
export function presetPeriod(days) {
  const to = todayIso()
  return { from: shiftIso(to, -(days - 1)), to }
}

// The period of the same length right before this one (what the backend compares with)
export function previousPeriod({ from, to }) {
  const days = periodDays(from, to)
  return { from: shiftIso(from, -days), to: shiftIso(from, -1) }
}

// Translation key of what is wrong with a custom period, or null when it is fine
export function periodErrorKey(from, to) {
  if (!from || !to) return 'admin.analytics.period.errorRequired'
  if (from > to) return 'errors.INVALID_DATE_RANGE'
  if (periodDays(from, to) > MAX_PERIOD_DAYS) return 'errors.DATE_RANGE_TOO_LONG'
  return null
}
