// Change against the previous period: a pill badge with an arrow icon, the signed percent and
// words for screen readers, so the meaning never depends on the color alone.
// Up = success fill, down = error fill, no change / nothing to compare = neutral.
import { useTranslation } from 'react-i18next'
import { formatSignedPercent } from '../../utils/format'
import { Badge } from '../ui/Badge'
import AnalyticsIcon from './AnalyticsIcon'

const VARIANTS = { up: 'success', down: 'error', flat: 'neutral' }

// value: percent (12.5 = +12.5 %) or null when there is nothing to compare with.
// isNew: shown as "new" instead of "—" when the previous value was zero but there is a current one.
function ChangeBadge({ value, isNew = false, className = '' }) {
  const { t } = useTranslation()

  if (value === null || value === undefined) {
    return (
      <Badge variant="neutral" className={className}>
        {isNew ? t('admin.analytics.change.new') : '—'}
        {!isNew && <span className="sr-only">{t('admin.analytics.change.none')}</span>}
      </Badge>
    )
  }

  const direction = value > 0 ? 'up' : value < 0 ? 'down' : 'flat'

  return (
    <Badge variant={VARIANTS[direction]} className={className}>
      <AnalyticsIcon name={direction} className="h-3.5 w-3.5" />
      <span className="sr-only">{t(`admin.analytics.change.${direction}`)}</span>
      {formatSignedPercent(value)}
    </Badge>
  )
}

export default ChangeBadge
