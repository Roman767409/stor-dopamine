// Text of an analytics insight in the UI language. The backend sends only a code with
// numbers (metrics) and thresholds (params); every sentence starts with an action.
import { formatNumber, formatPercent } from './format'

export const INSIGHT_ICONS = {
  RESTOCK_BESTSELLER: 'trendUp',
  DECLINING: 'trendDown',
  NO_SALES: 'clock',
  LOW_MARGIN_HIGH_VOLUME: 'alert',
  HIGH_MARGIN_LOW_VOLUME: 'star',
  CATEGORY_DOMINANCE: 'pie',
  MISSING_COST: 'receipt',
  INSUFFICIENT_DATA: 'info',
}

// Severity groups in display order with their heading keys
export const SEVERITY_GROUPS = [
  { severity: 'warning', key: 'admin.analytics.insights.groups.warning' },
  { severity: 'success', key: 'admin.analytics.insights.groups.success' },
  { severity: 'info', key: 'admin.analytics.insights.groups.info' },
]

function units(t, count) {
  return t('admin.analytics.unitsCount', { count: count ?? 0, value: formatNumber(count) })
}

function days(t, count) {
  return t('admin.analytics.daysCount', { count: count ?? 0, value: formatNumber(count) })
}

// Whole percents read better in a sentence: "81%"
function percent(value) {
  return formatPercent(value, 0)
}

// Sentence for one insight; an unknown (future) code gets a neutral text
export function insightText(insight, t) {
  const metrics = insight?.metrics ?? {}
  const params = insight?.params ?? {}
  const key = `admin.analytics.insights.text.${insight?.code}`

  switch (insight?.code) {
    case 'RESTOCK_BESTSELLER':
      return t(key, {
        growth: percent(metrics.units_growth_pct),
        previous: formatNumber(metrics.previous_units),
        units: units(t, metrics.units),
        top: percent(params.top_pct),
      })
    case 'DECLINING':
      return t(key, {
        drop: percent(Math.abs(metrics.units_growth_pct ?? 0)),
        previous: formatNumber(metrics.previous_units),
        units: units(t, metrics.units),
      })
    case 'NO_SALES':
      return metrics.never_sold || metrics.days_since_last_sale == null
        ? t('admin.analytics.insights.text.NO_SALES_NEVER', {
            age: days(t, metrics.days_since_created),
          })
        : t(key, { days: days(t, metrics.days_since_last_sale) })
    case 'LOW_MARGIN_HIGH_VOLUME':
      return t(key, { units: units(t, metrics.units), margin: percent(metrics.margin_pct) })
    case 'HIGH_MARGIN_LOW_VOLUME':
      return t(key, { units: units(t, metrics.units), margin: percent(metrics.margin_pct) })
    case 'CATEGORY_DOMINANCE':
      return t(key, { share: percent(metrics.share_pct) })
    case 'MISSING_COST':
      return t(key, {
        products: t('common.productsCount', {
          count: metrics.products_count ?? 0,
        }),
        share: percent(metrics.revenue_share_pct),
      })
    case 'INSUFFICIENT_DATA':
      return t(key, {
        orders: t('admin.analytics.ordersCount', {
          count: metrics.orders ?? 0,
          value: formatNumber(metrics.orders),
        }),
        min: formatNumber(params.min_orders),
      })
    default:
      return t('admin.analytics.insights.text.unknown')
  }
}
