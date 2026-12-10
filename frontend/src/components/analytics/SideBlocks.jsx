// Smaller blocks of the analytics page: Extras monetization and the 30-day demand plan.
// The demand plan is a numbered list like "Top products" of the old design (screenshot 43):
// the number in the accent, the product, the value on the right.
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { productPageHref } from '../../utils/analyticsLinks'
import { formatDecimal, formatDp, formatEur, formatNumber, formatPercent } from '../../utils/format'

// extras: summary.extras (the "Simulated" badge is in the section header)
export function ExtrasStats({ extras }) {
  const { t } = useTranslation()
  const rows = [
    {
      key: 'packs',
      label: t('admin.analytics.extras.packs', {
        count: extras.dp_packs_purchased,
        value: formatNumber(extras.dp_packs_purchased),
      }),
      value: formatEur(extras.dp_packs_revenue_eur),
      money: true,
      note: t('admin.analytics.extras.packsDp', { dp: formatDp(extras.dp_packs_dp) }),
    },
    {
      key: 'ads',
      label: t('admin.analytics.extras.ads', {
        count: extras.ad_rewards_granted,
        value: formatNumber(extras.ad_rewards_granted),
      }),
      value: formatDp(extras.ad_rewards_dp),
    },
    {
      key: 'themes',
      label: t('admin.analytics.extras.themes', {
        count: extras.themes_purchased,
        value: formatNumber(extras.themes_purchased),
      }),
      // Paid with the test card; DP only for purchases from before the card payment
      value: formatEur(extras.themes_revenue_eur ?? 0),
      money: true,
      note:
        extras.themes_dp_spent > 0
          ? t('admin.analytics.extras.themesDp', { dp: formatDp(extras.themes_dp_spent) })
          : null,
    },
  ]
  return (
    <>
      <dl className="data-rows flex flex-col text-body-s">
        {rows.map((row) => (
          <div key={row.key} className="flex items-baseline justify-between gap-4 py-3 first:pt-0">
            <dt className="min-w-0">
              {row.label}
              {row.note && <span className="block text-micro text-secondary">{row.note}</span>}
            </dt>
            <dd className={`text-price whitespace-nowrap ${row.money ? 'text-accent' : ''}`}>{row.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-caption text-secondary">{t('admin.analytics.extras.simulation')}</p>
    </>
  )
}

// forecast: GET /api/admin/analytics/forecast (status OK)
export function DemandPlan({ forecast }) {
  const { t } = useTranslation()
  const days = forecast.params.demand_days
  if (forecast.top_products.length === 0) {
    return <p className="text-body-s text-secondary">{t('admin.analytics.demand.empty')}</p>
  }
  return (
    <>
      <ol className="data-rows flex flex-col text-body-s">
        {forecast.top_products.map((item, index) => (
          <li key={item.product_id} className="flex items-center gap-3 py-3 first:pt-0 sm:gap-4">
            <span className="w-7 shrink-0 text-center font-heading text-h4 text-accent tabular-nums">{index + 1}</span>
            <span className="min-w-0 flex-1">
              <Link to={productPageHref(item.product_id)} className="card-link">
                {item.title}
              </Link>
              <span className="block text-micro text-secondary">
                {t('admin.analytics.demand.history', {
                  units: t('admin.analytics.unitsCount', {
                    count: item.units_history,
                    value: formatNumber(item.units_history),
                  }),
                  days: forecast.params.window_days,
                  share: item.share_pct === null ? '—' : formatPercent(item.share_pct),
                })}
              </span>
            </span>
            <span className="text-right">
              <span className="block font-bold whitespace-nowrap">
                {t('admin.analytics.demand.stock', {
                  count: item.suggested_stock,
                  value: formatNumber(item.suggested_stock),
                })}
              </span>
              <span className="block text-micro text-secondary">
                {t('admin.analytics.demand.expected', { value: formatDecimal(item.expected_units), days })}
              </span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-caption text-secondary">{t('admin.analytics.demand.note', { days })}</p>
    </>
  )
}
