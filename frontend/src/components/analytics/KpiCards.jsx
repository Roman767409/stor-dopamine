// KPI cards of the period (screenshot 43): glass cards with a Caption label, a large Unbounded
// value (money in the accent), the period in small print and, when comparing, the change against
// the previous period as a badge with an arrow.
import { useTranslation } from 'react-i18next'
import { formatDp, formatNumber, formatPercent } from '../../utils/format'
import GlassSurface from '../ui/GlassSurface'
import ChangeBadge from './ChangeBadge'

// key: field of kpis.current / previous / change_pct; money: DP amount
const CARDS = [
  { key: 'orders', label: 'admin.analytics.kpi.orders' },
  { key: 'revenue', label: 'admin.analytics.kpi.revenue', money: true },
  { key: 'units', label: 'admin.analytics.kpi.units' },
  { key: 'average_order_value', label: 'admin.analytics.kpi.averageOrder', money: true },
  { key: 'unique_buyers', label: 'admin.analytics.kpi.buyers' },
  { key: 'profit', label: 'admin.analytics.kpi.profit', money: true },
]

// periodLabel: short text of the period, e.g. "30 days"
function KpiCards({ kpis, compare, periodLabel }) {
  const { t } = useTranslation()
  const { current, previous, change_pct: change } = kpis

  function format(card, value) {
    return card.money ? formatDp(value) : formatNumber(value)
  }

  // Extra line under some cards
  function note(card) {
    if (card.key === 'profit') {
      return current.profit_coverage_pct === null
        ? t('admin.analytics.kpi.profitNoSales')
        : t('admin.analytics.kpi.profitCoverage', {
            share: formatPercent(current.profit_coverage_pct),
          })
    }
    if (card.key === 'unique_buyers') {
      return t('admin.analytics.kpi.newUsers', {
        count: current.new_users,
        value: formatNumber(current.new_users),
      })
    }
    return null
  }

  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 xl:grid-cols-3">
      {CARDS.map((card) => {
        const extra = note(card)
        return (
          <GlassSurface as="li" key={card.key} className="flex min-w-0 flex-col gap-2 p-5 sm:p-6">
            <span className="flex items-baseline justify-between gap-3">
              <span className="text-caption text-secondary">{t(card.label)}</span>
              {periodLabel && <span className="text-micro whitespace-nowrap text-secondary">{periodLabel}</span>}
            </span>
            <span className={`text-h3 break-words tabular-nums 2xl:text-h2 ${card.money ? 'text-accent' : ''}`}>
              {format(card, current[card.key])}
            </span>
            {compare && (
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <ChangeBadge value={change[card.key]} isNew={change[card.key] === null && current[card.key] > 0} />
                <span className="text-micro text-secondary">
                  {t('admin.analytics.kpi.previous', { value: format(card, previous[card.key]) })}
                </span>
              </span>
            )}
            {extra && <span className="text-micro text-secondary">{extra}</span>}
          </GlassSurface>
        )
      })}
    </ul>
  )
}

export default KpiCards
