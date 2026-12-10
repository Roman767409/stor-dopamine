// Admin "Analytics" screen: sales of a period against the previous one, a daily chart
// with a forecast, products (best / worst / without sales), categories and sellers,
// rule-based advice, the 30-day demand plan and the simulated Extras income.
// Data: GET /api/admin/analytics/{summary,products,insights,forecast}; CSV via /export.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import api from '../api'
import AnalyticsControls, { ToggleChip } from '../components/analytics/AnalyticsControls'
import { CategoryBars, SellerBars } from '../components/analytics/Breakdown'
import InsightsPanel from '../components/analytics/InsightsPanel'
import KpiCards from '../components/analytics/KpiCards'
import ProductsTable from '../components/analytics/ProductsTable'
import SalesChart from '../components/analytics/SalesChart'
import { DemandPlan, ExtrasStats } from '../components/analytics/SideBlocks'
import ErrorState from '../components/ErrorState'
import { Badge, Chip } from '../components/ui/Badge'
import Button from '../components/ui/Button'
import Dropdown from '../components/ui/Dropdown'
import GlassSurface from '../components/ui/GlassSurface'
import SkeletonBlock from '../components/ui/Skeleton'
import { IconInfo } from '../components/ui/icons'
import useAdminRequest from '../hooks/useAdminRequest'
import { DEFAULT_DAYS, periodDays, presetPeriod, previousPeriod, shiftIso, todayIso } from '../utils/analyticsPeriod'
import { getErrorKey, isForbidden } from '../utils/apiErrors'
import { readBlobError, saveBlob } from '../utils/download'
import { formatDayMonth, formatDecimal, formatDp, formatNumber } from '../utils/format'

const BASE = '/api/admin/analytics'
const METRICS = ['revenue', 'orders', 'units']
// Metrics the forecast endpoint predicts
const FORECAST_METRICS = ['revenue', 'units']
const HORIZONS = [7, 14, 30]
const PRODUCT_TABS = ['best', 'worst', 'none']
// Rows shown before "Show all"
const PRODUCTS_PREVIEW = 10
// Default order of each tab when it is opened
const TAB_DEFAULTS = {
  best: { sort: 'units', order: 'desc' },
  worst: { sort: 'units', order: 'asc' },
  none: { sort: 'units', order: 'asc' },
}

// Placeholder block while a section loads (neutral/soft with the shimmer)
function Skeleton({ height = 160 }) {
  const { t } = useTranslation()
  return (
    <div role="status">
      <span className="sr-only">{t('common.loading')}</span>
      <SkeletonBlock className="rounded-2xl" style={{ height }} />
    </div>
  )
}

// Loading / error / data states of one block; older data stays dimmed while new params load
function Block({ request, height, children }) {
  const { t } = useTranslation()
  if (request.error) return <ErrorState message={t(request.error)} onRetry={request.retry} />
  if (request.isLoading || !request.data) return <Skeleton height={height} />
  return (
    <div aria-busy={request.isRefreshing} className={request.isRefreshing ? 'opacity-60 transition-opacity' : undefined}>
      {children(request.data)}
    </div>
  )
}

// A block of the page: a glass card with an H4 title and optional actions on the right;
// `plain` drops the card (the products block puts its table into a card of its own)
function Section({ id, title, actions, plain = false, className = '', children }) {
  const header = (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 id={id} className="text-h4">
        {title}
      </h2>
      {actions}
    </div>
  )
  if (plain) {
    return (
      <section aria-labelledby={id} className={`min-w-0 ${className}`}>
        {header}
        {children}
      </section>
    )
  }
  return (
    <GlassSurface as="section" aria-labelledby={id} className={`min-w-0 p-5 sm:p-6 ${className}`}>
      {header}
      {children}
    </GlassSurface>
  )
}

// Secondary text under a block (hints, empty states)
function Note({ className = '', children }) {
  return <p className={`text-body-s text-secondary ${className}`}>{children}</p>
}

function AdminAnalyticsPage() {
  const { t } = useTranslation()
  const [preset, setPreset] = useState(DEFAULT_DAYS)
  const [period, setPeriod] = useState(() => presetPeriod(DEFAULT_DAYS))
  const [compare, setCompare] = useState(true)
  const [metric, setMetric] = useState('revenue')
  const [showForecast, setShowForecast] = useState(true)
  const [horizon, setHorizon] = useState(14)
  const [tab, setTab] = useState('best')
  const [productSort, setProductSort] = useState(TAB_DEFAULTS.best)
  const [categoryId, setCategoryId] = useState(null)
  const [showAllProducts, setShowAllProducts] = useState(false)
  const [exporting, setExporting] = useState(null)
  const [exportError, setExportError] = useState(null)
  const [exportForbidden, setExportForbidden] = useState(false)

  const previous = previousPeriod(period)
  // The forecast continues the period, from its last complete day at the latest
  const forecastTo = [period.to, shiftIso(todayIso(), -1)].sort()[0]

  const summary = useAdminRequest(`${BASE}/summary`, period, 'admin.analytics.loadError')
  const previousSummary = useAdminRequest(compare ? `${BASE}/summary` : null, previous, 'admin.analytics.loadError')
  const productParams = { ...period, ...productSort, limit: 500 }
  if (categoryId !== null) productParams.category_id = categoryId
  const products = useAdminRequest(`${BASE}/products`, productParams, 'admin.analytics.loadError')
  const insights = useAdminRequest(`${BASE}/insights`, period, 'admin.analytics.loadError')
  const forecast = useAdminRequest(`${BASE}/forecast`, { horizon, to: forecastTo }, 'admin.analytics.loadError')

  if (exportForbidden || [summary, previousSummary, products, insights, forecast].some((r) => r.forbidden)) {
    // The page title comes from AdminLayout
    return <ErrorState message={t('errors.FORBIDDEN')} />
  }

  function choosePreset(days) {
    setPreset(days)
    setPeriod(presetPeriod(days))
  }

  function chooseCustom(range) {
    setPreset('custom')
    setPeriod(range)
  }

  function chooseTab(next) {
    setTab(next)
    setProductSort(TAB_DEFAULTS[next])
    setShowAllProducts(false)
  }

  function sortProducts(field) {
    setProductSort((current) =>
      current.sort === field
        ? { sort: field, order: current.order === 'asc' ? 'desc' : 'asc' }
        : { sort: field, order: tab === 'worst' ? 'asc' : 'desc' }
    )
  }

  function selectCategory(id) {
    setCategoryId(id)
    setShowAllProducts(false)
    document.getElementById('analytics-products')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // CSV through the authenticated client; the file name is built here because the
  // Content-Disposition header is not readable across origins
  async function exportCsv(type) {
    setExporting(type)
    setExportError(null)
    const params = { type, ...period }
    if (type === 'products') {
      Object.assign(params, productSort)
      if (categoryId !== null) params.category_id = categoryId
    }
    try {
      const response = await api.get(`${BASE}/export`, { params, responseType: 'blob' })
      saveBlob(response.data, `analytics-${type}-${period.from}_${period.to}.csv`)
    } catch (error) {
      await readBlobError(error)
      if (isForbidden(error)) setExportForbidden(true)
      setExportError(getErrorKey(error, 'admin.analytics.export.error'))
    } finally {
      setExporting(null)
    }
  }

  // --- Chart points ---
  const metricLabel = t(`admin.analytics.chart.metrics.${metric}`)
  const formatValue = metric === 'revenue' ? formatDp : formatNumber
  const daily = summary.data?.daily ?? []
  const previousDaily =
    compare && previousSummary.data?.period?.from === previous.from ? previousSummary.data.daily : null
  const forecastData = forecast.data
  const forecastAvailable = FORECAST_METRICS.includes(metric)
  const forecastShown = showForecast && forecastAvailable && forecastData?.status === 'OK'

  const points = daily.map((day, index) => ({
    date: day.date,
    value: day[metric],
    previous: previousDaily?.[index]?.[metric] ?? null,
    previousDate: previousDaily?.[index]?.date ?? null,
    forecast: null,
    low: null,
    high: null,
  }))
  if (forecastShown) {
    for (const day of forecastData.forecast) {
      // A forecast in whole DP: cents would suggest a precision it does not have
      const round = metric === 'revenue' ? Math.round : (value) => value
      const values = {
        forecast: round(day[metric]),
        low: round(day[`${metric}_low`]),
        high: round(day[`${metric}_high`]),
      }
      const existing = points.find((point) => point.date === day.date)
      if (existing) Object.assign(existing, values)
      else points.push({ date: day.date, value: null, previous: null, previousDate: null, ...values })
    }
  }

  const periodTotal = daily.reduce((sum, day) => sum + day[metric], 0)
  const best = daily.reduce((top, day) => (top === null || day[metric] > top[metric] ? day : top), null)
  const chartLabel = [
    t('admin.analytics.chart.label', {
      metric: metricLabel,
      from: formatDayMonth(period.from),
      to: formatDayMonth(period.to),
      total: formatValue(periodTotal),
    }),
    best && best[metric] > 0
      ? t('admin.analytics.chart.labelBest', { date: formatDayMonth(best.date), value: formatValue(best[metric]) })
      : '',
    forecastShown
      ? t('admin.analytics.chart.labelForecast', {
          count: forecastData.horizon,
          total: formatValue(metric === 'revenue' ? Math.round(forecastData.totals[metric]) : forecastData.totals[metric]),
        })
      : '',
  ]
    .filter(Boolean)
    .join('. ')

  // Trend per day with its sign; DP in whole numbers, units with one decimal
  function trendText(value) {
    const rounded = metric === 'revenue' ? Math.round(value) : Math.round(value * 10) / 10
    const text = metric === 'revenue' ? formatDp(rounded) : formatDecimal(rounded)
    return rounded > 0 ? `+${text}` : text
  }

  // --- Products of the current tab ---
  const allProducts = products.data?.items ?? []
  const tabProducts = allProducts.filter((item) => (tab === 'none' ? item.units === 0 : item.units > 0))
  const shownProducts = showAllProducts ? tabProducts : tabProducts.slice(0, PRODUCTS_PREVIEW)
  const categories = summary.data?.categories ?? []
  const noSales = summary.data && summary.data.kpis.current.orders === 0

  return (
    <>
      {/* The page title (H1) comes from AdminLayout */}
      <div className="flex flex-col gap-6">
        <AnalyticsControls
          period={period}
          preset={preset}
          onPreset={choosePreset}
          onCustom={chooseCustom}
          compare={compare}
          onCompareChange={setCompare}
          onExport={exportCsv}
          exporting={exporting}
          exportError={exportError}
        />

        {noSales && (
          <GlassSurface role="status" radius="lg" className="flex gap-3 p-4 text-body-s">
            <span className="insight-icon">
              <IconInfo />
            </span>
            <div>
              <p className="font-bold">{t('admin.analytics.empty.title')}</p>
              <p className="text-secondary">{t('admin.analytics.empty.text')}</p>
            </div>
          </GlassSurface>
        )}

        <Block request={summary} height={220}>
          {(data) => (
            <KpiCards
              kpis={data.kpis}
              compare={compare}
              periodLabel={t('admin.analytics.period.days', { count: periodDays(period.from, period.to) })}
            />
          )}
        </Block>

        <Section
          id="analytics-chart"
          title={t('admin.analytics.chart.title')}
          actions={
            <div role="group" aria-label={t('admin.analytics.chart.metric')} className="flex flex-wrap gap-2">
              {METRICS.map((item) => (
                <Chip key={item} variant="jelly" selected={metric === item} onClick={() => setMetric(item)}>
                  {t(`admin.analytics.chart.metrics.${item}`)}
                </Chip>
              ))}
            </div>
          }
        >
          <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3">
            <ToggleChip pressed={showForecast} onChange={setShowForecast} disabled={!forecastAvailable}>
              {t('admin.analytics.forecast.toggle')}
            </ToggleChip>
            {showForecast && forecastAvailable && (
              <div role="group" aria-label={t('admin.analytics.forecast.horizon')} className="flex flex-wrap items-center gap-2">
                <span className="text-caption text-secondary" aria-hidden="true">
                  {t('admin.analytics.forecast.horizon')}
                </span>
                {HORIZONS.map((days) => (
                  <Chip key={days} variant="jelly" selected={horizon === days} onClick={() => setHorizon(days)}>
                    {t('admin.analytics.period.days', { count: days })}
                  </Chip>
                ))}
              </div>
            )}
          </div>

          <Block request={summary} height={260}>
            {() => (
              <SalesChart points={points} formatValue={formatValue} label={chartLabel} valueLabel={metricLabel} />
            )}
          </Block>

          <div className="mt-4 text-body-s" aria-live="polite">
            {!forecastAvailable && showForecast && <Note>{t('admin.analytics.forecast.notForOrders')}</Note>}
            {forecastAvailable && showForecast && forecast.error && (
              <p className="text-error">
                {t(forecast.error)}{' '}
                <button type="button" onClick={forecast.retry} className="card-link">
                  {t('common.tryAgain')}
                </button>
              </p>
            )}
            {forecastAvailable && showForecast && forecastData?.status === 'INSUFFICIENT_DATA' && (
              <p className="text-secondary">
                {t('admin.analytics.forecast.insufficient', {
                  count: forecastData.params.min_history_days,
                  days: forecastData.history_days,
                })}
              </p>
            )}
            {forecastShown && (
              <div className="flex gap-2 text-secondary">
                <IconInfo size={18} className="mt-0.5 shrink-0 text-accent" />
                <p>
                  {t(`admin.analytics.forecast.methods.${forecastData.method}`, {
                    defaultValue: t('admin.analytics.forecast.methods.default'),
                  })}{' '}
                  {t('admin.analytics.forecast.trend', {
                    value: trendText(forecastData.models[metric].trend_per_day),
                    window: forecastData.params.window_days,
                  })}{' '}
                  <strong>{t('admin.analytics.forecast.disclaimer')}</strong>
                </p>
              </div>
            )}
          </div>
        </Section>

        <Section id="analytics-insights" title={t('admin.analytics.insights.title')}>
          <Block request={insights} height={180}>
            {(data) => <InsightsPanel data={data} onSelectCategory={selectCategory} />}
          </Block>
        </Section>

        <Section id="analytics-products" title={t('admin.analytics.products.title')} plain>
          <div className="mb-4 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div role="group" aria-label={t('admin.analytics.products.view')} className="flex flex-wrap gap-2">
              {PRODUCT_TABS.map((item) => (
                <Chip key={item} variant="jelly" selected={tab === item} onClick={() => chooseTab(item)}>
                  {t(`admin.analytics.products.tabs.${item}`)}
                </Chip>
              ))}
            </div>
            <Dropdown
              id="analytics-category"
              label={t('common.category')}
              value={categoryId === null ? '' : String(categoryId)}
              options={[
                { value: '', label: t('admin.analytics.products.allCategories') },
                ...categories.map((category) => ({ value: String(category.category_id), label: category.name })),
              ]}
              onChange={(value) => selectCategory(value ? Number(value) : null)}
              align="end"
              className="sm:w-64"
              menuClassName="min-w-full"
            />
          </div>
          <p className="mb-3 text-caption text-secondary">{t(`admin.analytics.products.tabHints.${tab}`)}</p>

          <Block request={products} height={300}>
            {() =>
              tabProducts.length === 0 ? (
                <GlassSurface className="px-4 py-10 text-center">
                  <Note>{t(`admin.analytics.products.empty.${tab}`)}</Note>
                </GlassSurface>
              ) : (
                <>
                  <ProductsTable
                    items={shownProducts}
                    sort={productSort.sort}
                    order={productSort.order}
                    onSort={sortProducts}
                    sortDisabled={tab === 'none'}
                    caption={t(`admin.analytics.products.tabs.${tab}`)}
                  />
                  {tabProducts.length > PRODUCTS_PREVIEW && (
                    <Button
                      variant="secondary"
                      size="s"
                      onClick={() => setShowAllProducts((value) => !value)}
                      aria-expanded={showAllProducts}
                      className="mt-4"
                    >
                      {showAllProducts
                        ? t('admin.analytics.products.showLess')
                        : t('admin.analytics.products.showAll', { count: tabProducts.length })}
                    </Button>
                  )}
                </>
              )
            }
          </Block>
        </Section>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <Section id="analytics-categories" title={t('admin.analytics.breakdown.categories')}>
            <Block request={summary} height={180}>
              {(data) =>
                data.categories.length === 0 ? (
                  <Note>{t('admin.analytics.breakdown.empty')}</Note>
                ) : (
                  <CategoryBars categories={data.categories} selectedId={categoryId} onSelect={selectCategory} />
                )
              }
            </Block>
          </Section>
          <Section id="analytics-sellers" title={t('admin.analytics.breakdown.sellers')}>
            <Block request={summary} height={180}>
              {(data) =>
                data.sellers.length === 0 ? (
                  <Note>{t('admin.analytics.breakdown.empty')}</Note>
                ) : (
                  <SellerBars sellers={data.sellers} />
                )
              }
            </Block>
          </Section>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <Section id="analytics-demand" title={t('admin.analytics.demand.title', { count: 30 })}>
            <Block request={forecast} height={200}>
              {(data) =>
                data.status === 'OK' ? (
                  <DemandPlan forecast={data} />
                ) : (
                  <Note>
                    {t('admin.analytics.forecast.insufficient', {
                      count: data.params.min_history_days,
                      days: data.history_days,
                    })}
                  </Note>
                )
              }
            </Block>
          </Section>
          <Section
            id="analytics-extras"
            title={t('admin.analytics.extras.title')}
            actions={<Badge>{t('extras.simulated')}</Badge>}
          >
            <Block request={summary} height={160}>
              {(data) => <ExtrasStats extras={data.extras} />}
            </Block>
          </Section>
        </div>

      </div>
    </>
  )
}

export default AdminAnalyticsPage
