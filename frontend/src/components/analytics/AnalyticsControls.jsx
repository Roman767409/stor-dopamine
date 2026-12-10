// Analytics toolbar: period (preset chips or custom dates), comparison switch, CSV export.
// Chips are the D1 pills: the chosen one is the jelly accent pill (like the selected menu row),
// the others glass. Dates are pill fields; export buttons are secondary S buttons.
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PRESET_DAYS, periodDays, periodErrorKey, previousPeriod } from '../../utils/analyticsPeriod'
import { formatLocalDate } from '../../utils/format'
import { errorClass, labelClass } from '../../utils/styles'
import { Chip } from '../ui/Badge'
import Button from '../ui/Button'
import { IconCheck } from '../ui/icons'
import AnalyticsIcon from './AnalyticsIcon'

// Dates are "YYYY-MM-DD"; shown in the UI language
function rangeText(range) {
  return `${formatLocalDate(`${range.from}T00:00:00Z`)} – ${formatLocalDate(`${range.to}T00:00:00Z`)}`
}

// A switch as a chip: pressed = jelly pill with a tick
export function ToggleChip({ pressed, onChange, disabled = false, children }) {
  return (
    <Chip variant="jelly" selected={pressed} disabled={disabled} onClick={() => onChange(!pressed)}>
      {pressed && <IconCheck />}
      {children}
    </Chip>
  )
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
  const dateFields = [
    { key: 'from', label: 'admin.analytics.period.from', max: draft.to },
    { key: 'to', label: 'admin.analytics.period.to', min: draft.from },
  ]

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-2">
          <span id={`${ids}-period`} className={labelClass}>
            {t('admin.analytics.period.label')}
          </span>
          <div role="group" aria-labelledby={`${ids}-period`} className="flex flex-wrap gap-2">
            {PRESET_DAYS.map((days) => (
              <Chip
                key={days}
                variant="jelly"
                selected={preset === days}
                onClick={() => {
                  setShowCustom(false)
                  setDraftError(null)
                  onPreset(days)
                }}
              >
                {t('admin.analytics.period.days', { count: days })}
              </Chip>
            ))}
            <Chip
              variant="jelly"
              selected={preset === 'custom'}
              aria-expanded={showCustom}
              aria-controls={`${ids}-custom`}
              onClick={() => {
                setDraft(period)
                setShowCustom((value) => !value)
              }}
            >
              {t('admin.analytics.period.custom')}
            </Chip>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          {['products', 'daily'].map((type) => (
            <Button
              key={type}
              variant="secondary"
              size="s"
              onClick={() => onExport(type)}
              disabled={exporting !== null && exporting !== type}
              loading={exporting === type}
              icon={<AnalyticsIcon name="download" className="h-4 w-4" />}
            >
              {exporting === type ? t('admin.analytics.export.busy') : t(`admin.analytics.export.${type}`)}
            </Button>
          ))}
        </div>
      </div>

      {showCustom && (
        <form
          id={`${ids}-custom`}
          onSubmit={applyCustom}
          noValidate
          className="flex max-w-xl flex-col gap-4 sm:flex-row sm:items-end"
        >
          {dateFields.map((field) => (
            <div key={field.key} className="flex flex-1 flex-col">
              <label htmlFor={`${ids}-${field.key}`} className={`${labelClass} mb-1.5 ${draftError ? 'is-invalid' : ''}`}>
                {t(field.label)}
              </label>
              <div className="field-pill">
                <input
                  id={`${ids}-${field.key}`}
                  type="date"
                  value={draft[field.key]}
                  min={field.min || undefined}
                  max={field.max || undefined}
                  onChange={(event) => setDraft((value) => ({ ...value, [field.key]: event.target.value }))}
                  aria-invalid={draftError ? 'true' : undefined}
                  aria-describedby={draftError ? `${ids}-error` : undefined}
                />
              </div>
            </div>
          ))}
          {/* Lines up with the 44px pill fields */}
          <Button type="submit" size="s" className="sm:mb-[3px]">
            {t('admin.analytics.period.apply')}
          </Button>
        </form>
      )}
      {draftError && (
        <p id={`${ids}-error`} role="alert" className={`${errorClass} -mt-2 px-5`}>
          {t(draftError, { count: 365 })}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-body-s">
          <span className="font-bold">{rangeText(period)}</span>{' '}
          <span className="text-secondary">
            ({t('admin.analytics.period.days', { count: periodDays(period.from, period.to) })})
          </span>
          {compare && (
            <span className="block text-caption text-secondary">
              {t('admin.analytics.period.comparedWith', { range: rangeText(previous) })}
            </span>
          )}
        </p>
        <div className="self-start sm:self-auto">
          <ToggleChip pressed={compare} onChange={onCompareChange}>
            {t('admin.analytics.period.compare')}
          </ToggleChip>
        </div>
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
