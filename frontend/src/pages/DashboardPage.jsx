// Savings dashboard: key metrics, 30-day chart, categories, milestones and week comparison
// from GET /api/analytics/savings
import { useEffect, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import api from '../api'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import PageContainer from '../components/PageContainer'
import SavingsChart from '../components/SavingsChart'
import { getErrorKey } from '../utils/apiErrors'
import { isLanguageReload, makeRequestKey } from '../utils/requestKey'
import { formatDp, formatNumber, toNumber } from '../utils/format'
import GlassSurface from '../components/ui/GlassSurface'
import Skeleton from '../components/ui/Skeleton'
import { IconCart, IconCheck } from '../components/ui/icons'

const MILESTONES = [1000, 10000, 50000]
const DAYS = 30

// Placeholder in the shape of the dashboard: four KPI cards and two wide cards
function DashboardSkeleton() {
  const { t } = useTranslation()
  return (
    <div role="status">
      <span className="sr-only">{t('common.loading')}</span>
      <div className="flex flex-col gap-6" aria-hidden="true">
        <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-24 rounded-3xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Skeleton className="h-72 rounded-3xl lg:col-span-2" />
          <Skeleton className="h-72 rounded-3xl" />
        </div>
      </div>
    </div>
  )
}

function DashboardPage() {
  const { t, i18n } = useTranslation()
  const [attempt, setAttempt] = useState(0)
  // Last server answer together with the request key it belongs to (error is a translation key)
  const [result, setResult] = useState({ key: null, savings: null, error: null })

  // The language is part of the key: category names come localized
  const requestKey = makeRequestKey([DAYS, attempt], i18n.language)
  // After a language switch the dashboard stays on screen until the new names arrive
  const isLoading = result.key !== requestKey && !isLanguageReload(result.key, requestKey)

  useEffect(() => {
    // Ignore and abort the request if a retry starts or the page is left
    const controller = new AbortController()
    let cancelled = false
    const [days] = JSON.parse(requestKey)

    api
      .get('/api/analytics/savings', { params: { days }, signal: controller.signal })
      .then((response) => {
        if (cancelled) return
        setResult({ key: requestKey, savings: response.data, error: null })
      })
      .catch((error) => {
        if (cancelled) return
        setResult({
          key: requestKey,
          savings: null,
          error: getErrorKey(error, 'dashboard.loadError'),
        })
      })

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [requestKey])

  if (isLoading) {
    return (
      <PageContainer title={t('dashboard.title')}>
        <DashboardSkeleton />
      </PageContainer>
    )
  }

  if (result.error) {
    return (
      <PageContainer title={t('dashboard.title')}>
        <ErrorState message={t(result.error)} onRetry={() => setAttempt((count) => count + 1)} />
      </PageContainer>
    )
  }

  const savings = result.savings

  // No orders yet: nothing to chart, show a friendly hint instead of empty widgets
  if (toNumber(savings.orders_count) === 0) {
    return (
      <PageContainer title={t('dashboard.title')}>
        <EmptyState
          icon={<IconCart />}
          title={t('dashboard.emptyTitle')}
          text={t('dashboard.emptyText')}
          actionLabel={t('common.goToShop')}
          actionTo="/shop"
        />
      </PageContainer>
    )
  }

  const total = toNumber(savings.total_saved)
  const daily = (savings.by_day ?? []).map((day) => ({
    date: day.date,
    amount: toNumber(day.amount),
  }))
  const categories = (savings.by_category ?? []).map((item) => ({
    slug: item.slug,
    name: item.category,
    amount: toNumber(item.amount),
  }))

  const metrics = [
    { key: 'dashboard.savedMoney', value: formatDp(total) },
    { key: 'dashboard.orders', value: formatNumber(savings.orders_count) },
    { key: 'dashboard.averageOrder', value: formatDp(savings.average_order_value) },
    { key: 'dashboard.largestOrder', value: formatDp(savings.largest_order) },
  ]

  const categoryTotal = categories.reduce((sum, item) => sum + item.amount, 0)

  const goal = MILESTONES[MILESTONES.length - 1]
  const progress = Math.min(total / goal, 1) * 100

  const lastWeek = toNumber(savings.last_week_total)
  const previousWeek = toNumber(savings.previous_week_total)
  // No percentage when the previous week is 0 (division by zero)
  const weekChange =
    previousWeek > 0 ? Math.round(((lastWeek - previousWeek) / previousWeek) * 100) : null
  const isUp = weekChange !== null && weekChange >= 0

  return (
    <PageContainer
      title={t('dashboard.title')}
      subtitle={
        <Trans
          i18nKey="dashboard.notSpent"
          values={{ amount: formatDp(total) }}
          components={{ strong: <strong className="font-bold text-accent" /> }}
        />
      }
    >
      <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
        {metrics.map((metric, index) => (
          <GlassSurface key={metric.key} className="flex min-w-0 flex-col gap-1 p-4 sm:p-6">
            <p className="text-caption text-secondary">{t(metric.key)}</p>
            <p className={`text-price font-bold sm:text-h2 ${index === 0 ? 'text-accent' : ''}`}>{metric.value}</p>
          </GlassSurface>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <GlassSurface as="section" className="min-w-0 p-5 sm:p-6 lg:col-span-2" aria-labelledby="chart-title">
          <h2 id="chart-title" className="text-h4 mb-4">
            {t('common.lastDays', { count: DAYS })}
          </h2>
          <SavingsChart data={daily} />
        </GlassSurface>

        <GlassSurface as="section" className="p-5 sm:p-6" aria-labelledby="categories-title">
          <h2 id="categories-title" className="text-h4 mb-5">
            {t('dashboard.byCategory')}
          </h2>
          <ul className="flex flex-col gap-5">
            {categories.map((item) => {
              const percent = categoryTotal > 0 ? Math.round((item.amount / categoryTotal) * 100) : 0
              return (
                <li key={item.slug} className="flex flex-col gap-2">
                  <div className="flex justify-between gap-4 text-body-s">
                    <span className="min-w-0 font-bold break-words">{item.name}</span>
                    <span className="whitespace-nowrap text-secondary">
                      {formatDp(item.amount)} · {percent}%
                    </span>
                  </div>
                  <div className="progress-track h-2" aria-hidden="true">
                    <div className="progress-fill" style={{ width: `${percent}%` }} />
                  </div>
                </li>
              )
            })}
          </ul>
        </GlassSurface>

        <GlassSurface as="section" className="p-5 sm:p-6 lg:col-span-2" aria-labelledby="milestones-title">
          <h2 id="milestones-title" className="text-h4 mb-6">
            {t('dashboard.milestones')}
          </h2>

          <div
            className="relative mx-3 pb-6 sm:pb-14"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={goal}
            aria-valuenow={Math.min(total, goal)}
            aria-label={t('dashboard.progressTo', { amount: formatDp(goal) })}
          >
            <div className="progress-track mt-2 h-2">
              <div className="progress-fill" style={{ width: `${progress}%` }} />
            </div>
            {MILESTONES.map((milestone, index) => {
              const isReached = total >= milestone
              const isFirst = index === 0
              const isLast = index === MILESTONES.length - 1
              return (
                <div
                  key={milestone}
                  className={`absolute top-0 flex flex-col gap-1.5 ${isLast ? 'items-end text-right' : isFirst ? 'items-start' : 'items-center text-center'}`}
                  style={{
                    left: `${(milestone / goal) * 100}%`,
                    transform: isLast ? 'translateX(calc(-100% + 12px))' : isFirst ? 'translateX(-12px)' : 'translateX(-50%)',
                  }}
                  aria-hidden="true"
                >
                  <span className={`timeline-dot ${isReached ? 'is-current' : ''}`}>{isReached && <IconCheck />}</span>
                  <span className="whitespace-nowrap text-label-s font-bold max-sm:hidden">{formatDp(milestone)}</span>
                  <span className={`whitespace-nowrap text-micro max-sm:hidden ${isReached ? 'text-accent' : 'text-secondary'}`}>
                    {isReached ? t('dashboard.reached') : t('dashboard.toGo', { amount: formatDp(milestone - total) })}
                  </span>
                </div>
              )
            })}
          </div>

          {/* The same steps as text: visible on phones, where the marker labels would overlap;
              for screen readers everywhere (the markers above are drawn) */}
          <ul className="flex flex-col gap-1.5 text-body-s sm:sr-only">
            {MILESTONES.map((milestone) => (
              <li key={milestone} className="flex justify-between gap-4">
                <span className="font-bold">{formatDp(milestone)}</span>
                <span className={total >= milestone ? 'text-accent' : 'text-secondary'}>
                  {total >= milestone ? t('dashboard.reached') : t('dashboard.toGo', { amount: formatDp(milestone - total) })}
                </span>
              </li>
            ))}
          </ul>
        </GlassSurface>

        <GlassSurface as="section" className="p-5 sm:p-6" aria-labelledby="week-title">
          <h2 id="week-title" className="text-h4 mb-4">
            {t('dashboard.comparedTitle')}
          </h2>
          {weekChange !== null && (
            <p className={`text-h2 ${isUp ? 'text-success' : 'text-error'}`}>
              <span aria-hidden="true">{isUp ? '↑ ' : '↓ '}</span>
              {Math.abs(weekChange)}%
              <span className="ml-2 text-body-s font-normal text-secondary">
                {isUp ? t('dashboard.moreThanPrevious') : t('dashboard.lessThanPrevious')}
              </span>
            </p>
          )}
          <dl className="mt-3 flex flex-col text-body-s data-rows">
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-secondary">{t('dashboard.last7Days')}</dt>
              <dd className="text-price text-accent whitespace-nowrap">{formatDp(lastWeek)}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-secondary">{t('dashboard.previous7Days')}</dt>
              <dd className="font-bold whitespace-nowrap">{formatDp(previousWeek)}</dd>
            </div>
          </dl>
          {weekChange === null && <p className="mt-3 text-caption text-secondary">{t('dashboard.noPreviousWeek')}</p>}
        </GlassSurface>
      </div>
    </PageContainer>
  )
}

export default DashboardPage
