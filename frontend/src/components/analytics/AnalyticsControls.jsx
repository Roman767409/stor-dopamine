// Analytics toolbar: period (presets or custom dates), comparison switch, CSV export
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PRESET_DAYS, periodDays, periodErrorKey, previousPeriod } from '../../utils/analyticsPeriod'
import { formatLocalDate } from '../../utils/format'
import { btnSmall, errorClass, focusRing, inputClass, labelClass } from '../../utils/styles'
import AnalyticsIcon from './AnalyticsIcon'

const pill = (active) =>
  `rounded-full px-4 py-2 text-sm font-medium ${active ? 'bg-gray-900 text-white' : 'bg-gray-200 hover:bg-gray-300'} ${focusRing}`

// Dates are "YYYY-MM-DD"; shown in the UI language
function rangeText(range) {
  return `${formatLocalDate(`${range.from}T00:00:00Z`)} – ${formatLocalDate(`${range.to}T00:00:00Z`)}`
}

// preset: one of PRESET_DAYS or 'custom'
function AnalyticsControls({
  period,
  preset,
  onPreset,
  onCustom,
  compare,
  onCompareChange,
  onExport,
  exporting,
  exportError,
}) {
  const { t } = useTranslation()
  const ids = useId()
  const [draft, setDraft] = useState(period)
  const [showCustom, setShowCustom] = useState(preset === 'custom')
  const [draftError, setDraftError] = useState(null)

  function applyCustom(event) {
    event.preventDefault()
    const errorKey = periodErrorKey(draft.from, draft.to)
    setDraftError(errorKey)
    if (!errorKey) onCustom({ from: draft.from, to: draft.to })
  }

  const previous = previousPeriod(period)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div className="flex flex-col gap-2">
          <span id={`${ids}-period`} className={labelClass}>
            {t('admin.analytics.period.label')}
          </span>
          <div role="group" aria-labelledby={`${ids}-period`} className="flex flex-wrap gap-2">
            {PRESET_DAYS.map((days) => (
              <button
                key={days}
                type="button"
                aria-pressed={preset === days}
                onClick={() => {
                  setShowCustom(false)
                  setDraftError(null)
                  onPreset(days)
                }}
                className={pill(preset === days)}
              >
                {t('admin.analytics.period.days', { count: days })}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={preset === 'custom'}
              aria-expanded={showCustom}
              aria-controls={`${ids}-custom`}
              onClick={() => {
                setDraft(period)
                setShowCustom((value) => !value)
              }}
              className={pill(preset === 'custom')}
            >
              {t('admin.analytics.period.custom')}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {['products', 'daily'].map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => onExport(type)}
              disabled={exporting !== null}
              aria-busy={exporting === type}
              className={`inline-flex items-center gap-2 ${btnSmall}`}
            >
              <AnalyticsIcon name="download" className="w-4 h-4" />
              {exporting === type ? t('admin.analytics.export.busy') : t(`admin.analytics.export.${type}`)}
            </button>
          ))}
        </div>
      </div>

      {showCustom && (
        <form
          id={`${ids}-custom`}
          onSubmit={applyCustom}
          noValidate
          className="flex flex-col sm:flex-row sm:items-end gap-4 max-w-xl"
        >
          <div className="flex flex-col gap-1 flex-1">
            <label htmlFor={`${ids}-from`} className={labelClass}>
              {t('admin.analytics.period.from')}
            </label>
            <input
              id={`${ids}-from`}
              type="date"
              value={draft.from}
              max={draft.to || undefined}
              onChange={(event) => setDraft((value) => ({ ...value, from: event.target.value }))}
              className={inputClass}
              aria-invalid={draftError ? 'true' : undefined}
              aria-describedby={draftError ? `${ids}-error` : undefined}
            />
          </div>
          <div className="flex flex-col gap-1 flex-1">
            <label htmlFor={`${ids}-to`} className={labelClass}>
              {t('admin.analytics.period.to')}
            </label>
            <input
              id={`${ids}-to`}
              type="date"
              value={draft.to}
              min={draft.from || undefined}
              onChange={(event) => setDraft((value) => ({ ...value, to: event.target.value }))}
              className={inputClass}
              aria-invalid={draftError ? 'true' : undefined}
              aria-describedby={draftError ? `${ids}-error` : undefined}
            />
          </div>
          <button type="submit" className={btnSmall}>
            {t('admin.analytics.period.apply')}
          </button>
        </form>
      )}
      {draftError && (
        <p id={`${ids}-error`} role="alert" className={errorClass}>
          {t(draftError, { count: 365 })}
        </p>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm">
        <p>
          <span className="font-medium">{rangeText(period)}</span>{' '}
          <span className="text-gray-600">
            ({t('admin.analytics.period.days', { count: periodDays(period.from, period.to) })})
          </span>
          {compare && (
            <span className="block text-xs text-gray-600">
              {t('admin.analytics.period.comparedWith', { range: rangeText(previous) })}
            </span>
          )}
        </p>
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            role="switch"
            checked={compare}
            onChange={(event) => onCompareChange(event.target.checked)}
            className={`w-4 h-4 accent-gray-900 ${focusRing}`}
          />
          {t('admin.analytics.period.compare')}
        </label>
      </div>

      {exportError && (
        <p role="alert" className={errorClass}>
          {t(exportError)}
        </p>
      )}
    </div>
  )
}

export default AnalyticsControls
