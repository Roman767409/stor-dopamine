// Advice cards grouped by severity: glass cards with a tinted round icon and a severity badge
// (error / success / accent fills from the tokens; the badge text says it, not only the color).
// Texts are built from the insight code, metrics and params in the UI language (utils/insightText.js).
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { manageProductHref, productPageHref } from '../../utils/analyticsLinks'
import { INSIGHT_ICONS, SEVERITY_GROUPS, insightText } from '../../utils/insightText'
import { Badge } from '../ui/Badge'
import GlassSurface from '../ui/GlassSurface'
import AnalyticsIcon from './AnalyticsIcon'

const SEVERITY_BADGES = { warning: 'error', success: 'success', info: 'soft' }
const GROUP_KEYS = Object.fromEntries(SEVERITY_GROUPS.map((group) => [group.severity, group.key]))

function InsightCard({ insight, onSelectCategory }) {
  const { t } = useTranslation()
  const code = insight.code
  const severity = SEVERITY_BADGES[insight.severity] ? insight.severity : 'info'
  return (
    <GlassSurface as="li" radius="lg" className="flex gap-3 p-4">
      <span className={`insight-icon is-${severity}`}>
        <AnalyticsIcon name={INSIGHT_ICONS[code] ?? 'info'} className="" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 text-body-s">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="text-label-s font-bold text-secondary">
            {t(`admin.analytics.insights.labels.${code}`, { defaultValue: code })}
          </p>
          <Badge variant={SEVERITY_BADGES[severity]}>{t(GROUP_KEYS[severity])}</Badge>
        </div>
        {insight.product_id && insight.title && (
          <Link to={productPageHref(insight.product_id)} className="card-link self-start">
            {insight.title}
          </Link>
        )}
        {code === 'CATEGORY_DOMINANCE' && insight.title && <p className="font-bold">{insight.title}</p>}
        <p>{insightText(insight, t)}</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-label-s">
          {insight.product_id && insight.title && (
            <Link to={manageProductHref(insight.title)} className="card-link">
              {t('admin.analytics.insights.manage')}
            </Link>
          )}
          {code === 'MISSING_COST' && (
            <Link to="/admin" className="card-link">
              {t('admin.analytics.insights.openProducts')}
            </Link>
          )}
          {code === 'CATEGORY_DOMINANCE' && insight.params?.category_id && (
            <button type="button" onClick={() => onSelectCategory(insight.params.category_id)} className="card-link">
              {t('admin.analytics.insights.showCategory')}
            </button>
          )}
        </div>
      </div>
    </GlassSurface>
  )
}

// data: GET /api/admin/analytics/insights
function InsightsPanel({ data, onSelectCategory }) {
  const { t } = useTranslation()

  if (data.status === 'INSUFFICIENT_DATA') {
    return (
      <GlassSurface radius="lg" className="flex gap-3 p-4 text-body-s">
        <span className="insight-icon">
          <AnalyticsIcon name="info" className="" />
        </span>
        <div className="flex flex-col gap-1">
          <p className="font-bold">{t('admin.analytics.insights.insufficientTitle')}</p>
          <p>{insightText(data.insights[0], t)}</p>
          <p className="text-secondary">{t('admin.analytics.insights.insufficientWhy')}</p>
        </div>
      </GlassSurface>
    )
  }

  if (data.insights.length === 0) {
    return <p className="text-body-s text-secondary">{t('admin.analytics.insights.none')}</p>
  }

  return (
    <div className="flex flex-col gap-6">
      {SEVERITY_GROUPS.map((group) => {
        const items = data.insights.filter((insight) => insight.severity === group.severity)
        if (items.length === 0) return null
        return (
          <section key={group.severity} aria-labelledby={`insights-${group.severity}`}>
            <h3 id={`insights-${group.severity}`} className="mb-3 text-label-title font-bold">
              {t(group.key)} <span className="font-normal text-secondary">({items.length})</span>
            </h3>
            <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">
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
        <p className="text-caption text-secondary">
          {t('admin.analytics.insights.more', { count: data.total - data.insights.length })}
        </p>
      )}
    </div>
  )
}

export default InsightsPanel
