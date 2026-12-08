// Change against the previous period: arrow icon + signed percent + words for screen
// readers, so the meaning never depends on the color alone
import { useTranslation } from 'react-i18next'
import { formatSignedPercent } from '../../utils/format'
import AnalyticsIcon from './AnalyticsIcon'

// value: percent (12.5 = +12.5 %) or null when there is nothing to compare with.
// newLabel: shown instead of "—" when the previous value was zero but there is a current one.
function ChangeBadge({ value, isNew = false, className = '' }) {
  const { t } = useTranslation()

  if (value === null || value === undefined) {
    return (
      <span className={`inline-flex items-center gap-1 text-xs text-gray-600 ${className}`}>
        {isNew ? t('admin.analytics.change.new') : '—'}
        {!isNew && <span className="sr-only">{t('admin.analytics.change.none')}</span>}
      </span>
    )
  }

  const direction = value > 0 ? 'up' : value < 0 ? 'down' : 'flat'
  const color =
    direction === 'up' ? 'text-[var(--chart-up)]' : direction === 'down' ? 'text-[var(--chart-down)]' : 'text-gray-600'

  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap ${color} ${className}`}>
      <AnalyticsIcon name={direction} className="w-3.5 h-3.5" />
      <span className="sr-only">{t(`admin.analytics.change.${direction}`)}</span>
      {formatSignedPercent(value)}
    </span>
  )
}

export default ChangeBadge
