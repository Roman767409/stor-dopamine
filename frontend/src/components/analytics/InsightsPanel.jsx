// Advice cards grouped by severity. Texts are built from the insight code, metrics and
// params in the UI language (utils/insightText.js).
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { manageProductHref, productPageHref } from '../../utils/analyticsLinks'
import { INSIGHT_ICONS, SEVERITY_GROUPS, insightText } from '../../utils/insightText'
import { focusRing } from '../../utils/styles'
import AnalyticsIcon from './AnalyticsIcon'

const linkClass = `underline underline-offset-2 hover:text-gray-600 rounded ${focusRing}`

// Icon color per severity (text color of the icon only; the group heading says it too)
const SEVERITY_ICON = {
  warning: 'text-[var(--chart-down)] bg-gray-100',
  success: 'text-[var(--chart-up)] bg-green-100',
  info: 'text-gray-700 bg-gray-100',
}

function InsightCard({ insight, onSelectCategory }) {
  const { t } = useTranslation()
  const code = insight.code
  return (
    <li className="flex gap-3 rounded-xl border border-gray-200 p-4">
      <span className={`flex w-9 h-9 items-center justify-center rounded-full ${SEVERITY_ICON[insight.severity] ?? SEVERITY_ICON.info}`}>
        <AnalyticsIcon name={INSIGHT_ICONS[code] ?? 'info'} />
      </span>
      <div className="flex-1 min-w-0 flex flex-col gap-1 text-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-600">
          {t(`admin.analytics.insights.labels.${code}`, { defaultValue: code })}
        </p>
        {insight.product_id && insight.title && (
          <Link to={productPageHref(insight.product_id)} className={`font-semibold break-words ${linkClass}`}>
            {insight.title}
          </Link>
        )}
        {code === 'CATEGORY_DOMINANCE' && insight.title && <p className="font-semibold">{insight.title}</p>}
        <p>{insightText(insight, t)}</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {insight.product_id && insight.title && (
            <Link to={manageProductHref(insight.title)} className={linkClass}>
              {t('admin.analytics.insights.manage')}
            </Link>
          )}
          {code === 'MISSING_COST' && (
            <Link to="/admin" className={linkClass}>
              {t('admin.analytics.insights.openProducts')}
            </Link>
          )}
          {code === 'CATEGORY_DOMINANCE' && insight.params?.category_id && (
            <button type="button" onClick={() => onSelectCategory(insight.params.category_id)} className={linkClass}>
              {t('admin.analytics.insights.showCategory')}
            </button>
          )}
        </div>
      </div>
    </li>
  )
}

// data: GET /api/admin/analytics/insights
function InsightsPanel({ data, onSelectCategory }) {
  const { t } = useTranslation()

  if (data.status === 'INSUFFICIENT_DATA') {
    return (
      <div className="flex gap-3 rounded-xl border border-gray-200 p-4 text-sm">
        <AnalyticsIcon name="info" className="w-5 h-5 mt-0.5 text-gray-700" />
        <div className="flex flex-col gap-1">
          <p className="font-semibold">{t('admin.analytics.insights.insufficientTitle')}</p>
          <p>{insightText(data.insights[0], t)}</p>
          <p className="text-gray-600">{t('admin.analytics.insights.insufficientWhy')}</p>
        </div>
      </div>
    )
  }

  if (data.insights.length === 0) {
    return <p className="text-sm text-gray-600">{t('admin.analytics.insights.none')}</p>
  }

  return (
    <div className="flex flex-col gap-6">
      {SEVERITY_GROUPS.map((group) => {
        const items = data.insights.filter((insight) => insight.severity === group.severity)
        if (items.length === 0) return null
        return (
          <section key={group.severity} aria-labelledby={`insights-${group.severity}`}>
            <h3 id={`insights-${group.severity}`} className="mb-3 text-base font-semibold">
              {t(group.key)} <span className="text-gray-600 font-normal">({items.length})</span>
            </h3>
            <ul className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              {items.map((insight, index) => (
                <InsightCard
                  key={`${insight.code}-${insight.product_id ?? insight.params?.category_id ?? index}`}
                  insight={insight}
                  onSelectCategory={onSelectCategory}
                />
              ))}
            </ul>
          </section>
        )
      })}
      {data.total > data.insights.length && (
        <p className="text-xs text-gray-600">
          {t('admin.analytics.insights.more', { count: data.total - data.insights.length })}
        </p>
      )}
    </div>
  )
}

export default InsightsPanel
