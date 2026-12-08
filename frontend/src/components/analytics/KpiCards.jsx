// KPI cards of the period, optionally with the change against the previous period
import { useTranslation } from 'react-i18next'
import { formatDp, formatNumber, formatPercent } from '../../utils/format'
import { cardClass } from '../../utils/styles'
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

function KpiCards({ kpis, compare }) {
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
    <ul className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 gap-4">
      {CARDS.map((card) => {
        const extra = note(card)
        return (
          <li key={card.key} className={`${cardClass} flex flex-col gap-1 min-w-0`}>
            <span className="text-sm text-gray-600">{t(card.label)}</span>
            <span className="text-2xl font-bold break-words">{format(card, current[card.key])}</span>
            {compare && (
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <ChangeBadge
                  value={change[card.key]}
                  isNew={change[card.key] === null && current[card.key] > 0}
                />
                <span className="text-xs text-gray-600">
                  {t('admin.analytics.kpi.previous', { value: format(card, previous[card.key]) })}
                </span>
              </span>
            )}
            {extra && <span className="text-xs text-gray-600">{extra}</span>}
          </li>
        )
      })}
    </ul>
  )
}

export default KpiCards
