// Daily sales chart in plain SVG (no chart library), drawn like "Last 30 days" of the savings
// dashboard: rounded accent bars on a thin border/input grid. On top: an optional previous
// period (a thin secondary line) and an optional forecast (a dashed accent line with its likely
// range as a soft accent band). Redraws to the container width.
//
// Accessibility: the SVG is role="img" with a summary; a focusable layer over it is a
// slider (arrow keys, Home, End) that moves the tooltip day by day and announces the
// values; "Show as table" lists every point.
import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatCompact, formatDayMonth } from '../../utils/format'
import { focusRing } from '../../utils/styles'
import Button from '../ui/Button'

const HEIGHT = 260
const PADDING = { top: 16, right: 8, bottom: 30, left: 48 }
const MIN_LABEL_GAP = 64
const MAX_BAR = 24

// Round axis maximum: 1, 2, 2.5 or 5 times a power of ten
function niceMax(value) {
  if (!(value > 0)) return 1
  const power = 10 ** Math.floor(Math.log10(value))
  for (const step of [1, 2, 2.5, 5, 10]) {
    if (step * power >= value) return step * power
  }
  return 10 * power
}

function hasValue(value) {
  return value !== null && value !== undefined
}

// SVG path through the points that have a value; a gap starts a new segment
function linePath(points, key, x, y) {
  let path = ''
  let drawing = false
  points.forEach((point, index) => {
    const value = point[key]
    if (!hasValue(value)) {
      drawing = false
      return
    }
    path += `${drawing ? 'L' : 'M'}${x(index).toFixed(1)},${y(value).toFixed(1)}`
    drawing = true
  })
  return path
}

// points: [{ date, value, previous, previousDate, forecast, low, high }] (null = no value)
// formatValue: number -> text; label: accessible summary of the chart
function SalesChart({ points, formatValue, label, valueLabel }) {
  const { t } = useTranslation()
  const containerRef = useRef(null)
  const [width, setWidth] = useState(0)
  const [active, setActive] = useState(null)
  const [showTable, setShowTable] = useState(false)
  const tableId = useId()

  useEffect(() => {
    const element = containerRef.current
    if (!element) return undefined
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.floor(entry.contentRect.width))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const count = points.length
  const hasPrevious = points.some((point) => hasValue(point.previous))
  const hasForecast = points.some((point) => hasValue(point.forecast))
  const plotWidth = Math.max(0, width - PADDING.left - PADDING.right)
  const plotHeight = HEIGHT - PADDING.top - PADDING.bottom
  const allValues = points
    .flatMap((point) => [point.value, point.previous, point.forecast, point.high])
    .filter((value) => Number.isFinite(value))
  const yMax = niceMax(Math.max(0, ...allValues))
  // One slot per day; bars, line points and labels sit in the middle of the slot
  const slot = count > 0 ? plotWidth / count : 0
  const barWidth = Math.max(1, Math.min(slot * 0.6, MAX_BAR))
  const x = (index) => PADDING.left + slot * index + slot / 2
  const y = (value) => PADDING.top + plotHeight - (value / yMax) * plotHeight
  const baseline = PADDING.top + plotHeight

  // The forecast line starts at the top of the last real bar, so the two join
  const firstForecast = points.findIndex((point) => hasValue(point.forecast))
  let forecastPath = ''
  let bandPath = ''
  if (firstForecast >= 0) {
    const forecastPoints = points
      .map((point, index) => ({ ...point, index }))
      .filter((point) => hasValue(point.forecast))
    const join = points
      .slice(0, firstForecast)
      .map((point, index) => ({ ...point, index }))
      .filter((point) => hasValue(point.value))
      .at(-1)
    const line = join ? [{ index: join.index, forecast: join.value }, ...forecastPoints] : forecastPoints
    forecastPath = line
      .map((point, i) => `${i === 0 ? 'M' : 'L'}${x(point.index).toFixed(1)},${y(point.forecast).toFixed(1)}`)
      .join('')
    const top = forecastPoints.map((point) => `${x(point.index).toFixed(1)},${y(point.high).toFixed(1)}`)
    const bottom = forecastPoints
      .slice()
      .reverse()
      .map((point) => `${x(point.index).toFixed(1)},${y(point.low).toFixed(1)}`)
    bandPath = `M${top.join('L')}L${bottom.join('L')}Z`
  }

  // About one date label per MIN_LABEL_GAP pixels
  const labelStep = Math.max(1, Math.ceil(count / Math.max(2, Math.floor(plotWidth / MIN_LABEL_GAP))))
  const yTicks = [0, yMax / 2, yMax]

  function pointText(point) {
    if (!point) return ''
    const parts = [formatDayMonth(point.date)]
    if (hasValue(point.value)) {
      parts.push(`${valueLabel}: ${formatValue(point.value)}`)
    }
    if (hasValue(point.previous)) {
      parts.push(
        t('admin.analytics.chart.previousValue', {
          date: formatDayMonth(point.previousDate),
          value: formatValue(point.previous),
        })
      )
    }
    if (hasValue(point.forecast)) {
      parts.push(
        t('admin.analytics.chart.forecastValue', {
          value: formatValue(point.forecast),
          low: formatValue(point.low),
          high: formatValue(point.high),
        })
      )
    }
    return parts.join('; ')
  }

  // Index of the day (slot) under the pointer
  function indexAt(clientX) {
    const rect = containerRef.current.getBoundingClientRect()
    const offset = clientX - rect.left - PADDING.left
    if (count <= 1 || slot <= 0) return 0
    return Math.min(count - 1, Math.max(0, Math.floor(offset / slot)))
  }

  function handleKeyDown(event) {
    const current = active ?? count - 1
    const moves = {
      ArrowLeft: current - 1,
      ArrowDown: current - 1,
      ArrowRight: current + 1,
      ArrowUp: current + 1,
      Home: 0,
      End: count - 1,
      PageUp: current + 7,
      PageDown: current - 7,
    }
    if (!(event.key in moves)) return
    event.preventDefault()
    setActive(Math.min(count - 1, Math.max(0, moves[event.key])))
  }

  // Default point for the keyboard: the last day with a real value
  const lastReal = points.findLastIndex((point) => hasValue(point.value))
  const activePoint = active === null ? null : points[active]
  const tooltipLeft = active === null ? 0 : x(active)
  const tooltipOnRight = tooltipLeft < width / 2

  // Date labels: the first starts at its bar, the ones near the right edge end there
  function labelAnchor(index) {
    if (x(index) - PADDING.left < 24) return 'start'
    if (width - PADDING.right - x(index) < 24) return 'end'
    return 'middle'
  }

  return (
    <div className="flex flex-col gap-3">
      <div ref={containerRef} className="relative w-full">
        {width > 0 && (
          <>
            <svg width={width} height={HEIGHT} role="img" aria-label={label} className="block">
              {/* Y axis: thin grid lines and values (as in the savings chart) */}
              {yTicks.map((tick) => (
                <g key={tick}>
                  <line
                    x1={PADDING.left}
                    x2={width - PADDING.right}
                    y1={y(tick)}
                    y2={y(tick)}
                    className={tick === 0 ? 'stroke-input' : 'stroke-input/25'}
                    strokeDasharray={tick === 0 ? undefined : '4 4'}
                  />
                  <text
                    x={PADDING.left - 8}
                    y={y(tick)}
                    dy="0.35em"
                    textAnchor="end"
                    className="fill-secondary text-micro"
                  >
                    {formatCompact(tick)}
                  </text>
                </g>
              ))}

              {/* The day under the pointer / keyboard: a soft accent column */}
              {activePoint && (
                <rect
                  x={PADDING.left + slot * active}
                  y={PADDING.top}
                  width={slot}
                  height={plotHeight}
                  rx={Math.min(6, slot / 2)}
                  className="fill-accent-soft"
                />
              )}

              {firstForecast >= 0 && (
                <g>
                  <line
                    x1={PADDING.left + slot * firstForecast}
                    x2={PADDING.left + slot * firstForecast}
                    y1={PADDING.top}
                    y2={baseline}
                    strokeDasharray="2 4"
                    className="stroke-secondary"
                  />
                  <path d={bandPath} className="fill-accent-soft" />
                </g>
              )}

              {/* Bars of the period */}
              {points.map((point, index) =>
                hasValue(point.value) && point.value > 0 ? (
                  <rect
                    key={point.date}
                    x={x(index) - barWidth / 2}
                    y={y(point.value)}
                    width={barWidth}
                    height={baseline - y(point.value)}
                    rx={Math.min(4, barWidth / 2)}
                    className="fill-accent"
                  />
                ) : null
              )}

              {hasPrevious && (
                <path
                  d={linePath(points, 'previous', x, y)}
                  fill="none"
                  strokeWidth={1.5}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  className="stroke-secondary"
                />
              )}
              {forecastPath && (
                <path
                  d={forecastPath}
                  fill="none"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  strokeLinecap="round"
                  className="stroke-accent"
                />
              )}

              {activePoint &&
                ['previous', 'forecast'].map((key) =>
                  hasValue(activePoint[key]) ? (
                    <circle
                      key={key}
                      cx={x(active)}
                      cy={y(activePoint[key])}
                      r={4}
                      strokeWidth={2}
                      className={`fill-page ${key === 'previous' ? 'stroke-secondary' : 'stroke-accent'}`}
                    />
                  ) : null
                )}

              {points.map((point, index) =>
                index % labelStep === 0 ? (
                  <text
                    key={point.date}
                    x={x(index)}
                    y={HEIGHT - 8}
                    textAnchor={labelAnchor(index)}
                    className="fill-secondary text-micro"
                  >
                    {formatDayMonth(point.date)}
                  </text>
                ) : null
              )}
            </svg>

            {/* Pointer and keyboard layer: a slider over the days */}
            <div
              role="slider"
              tabIndex={0}
              aria-label={t('admin.analytics.chart.explore')}
              aria-valuemin={0}
              aria-valuemax={Math.max(0, count - 1)}
              aria-valuenow={active ?? Math.max(0, lastReal)}
              aria-valuetext={pointText(points[active ?? Math.max(0, lastReal)])}
              className={`absolute inset-0 touch-pan-y rounded-2xl ${focusRing}`}
              onPointerMove={(event) => setActive(indexAt(event.clientX))}
              onPointerDown={(event) => setActive(indexAt(event.clientX))}
              onPointerLeave={(event) => {
                if (event.pointerType === 'mouse') setActive(null)
              }}
              onFocus={() => setActive((current) => current ?? Math.max(0, lastReal))}
              onBlur={() => setActive(null)}
              onKeyDown={handleKeyDown}
            />

            {activePoint && (
              <div
                className="glass glass-overlay pointer-events-none absolute top-1 z-10 max-w-[70%] rounded-2xl px-3 py-2 text-caption"
                style={
                  tooltipOnRight
                    ? { left: Math.min(tooltipLeft + 12, Math.max(0, width - 180)) }
                    : { right: Math.max(width - tooltipLeft + 12, 0) }
                }
                aria-hidden="true"
              >
                <p className="font-bold">{formatDayMonth(activePoint.date)}</p>
                {hasValue(activePoint.value) && (
                  <p>
                    {valueLabel}: <span className="font-bold text-accent">{formatValue(activePoint.value)}</span>
                  </p>
                )}
                {hasValue(activePoint.previous) && (
                  <p className="text-secondary">
                    {t('admin.analytics.chart.previousValue', {
                      date: formatDayMonth(activePoint.previousDate),
                      value: formatValue(activePoint.previous),
                    })}
                  </p>
                )}
                {hasValue(activePoint.forecast) && (
                  <p className="text-secondary">
                    {t('admin.analytics.chart.forecastValue', {
                      value: formatValue(activePoint.forecast),
                      low: formatValue(activePoint.low),
                      high: formatValue(activePoint.high),
                    })}
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-secondary">
          <li className="flex items-center gap-1.5">
            <svg width="12" height="12" aria-hidden="true">
              <rect x="2" y="1" width="8" height="11" rx="2" className="fill-accent" />
            </svg>
            {t('admin.analytics.chart.legendActual')}
          </li>
          {hasPrevious && (
            <li className="flex items-center gap-1.5">
              <svg width="20" height="8" aria-hidden="true">
                <line x1="1" x2="19" y1="4" y2="4" strokeWidth="1.5" strokeLinecap="round" className="stroke-secondary" />
              </svg>
              {t('admin.analytics.chart.legendPrevious')}
            </li>
          )}
          {hasForecast && (
            <li className="flex items-center gap-1.5">
              <svg width="20" height="12" aria-hidden="true">
                <rect x="0" y="0" width="20" height="12" rx="3" className="fill-accent-soft" />
                <line x1="1" x2="19" y1="6" y2="6" strokeWidth="2" strokeDasharray="6 4" className="stroke-accent" />
              </svg>
              {t('admin.analytics.chart.legendForecast')}
            </li>
          )}
        </ul>
        <Button
          variant="secondary"
          size="s"
          aria-expanded={showTable}
          aria-controls={tableId}
          onClick={() => setShowTable((value) => !value)}
        >
          {showTable ? t('admin.analytics.chart.hideTable') : t('admin.analytics.chart.showTable')}
        </Button>
      </div>

      {showTable && (
        <div
          id={tableId}
          role="region"
          aria-label={label}
          tabIndex={0}
          className={`glass relative max-h-80 overflow-auto rounded-2xl px-4 ${focusRing}`}
        >
          <table className="admin-table">
            <caption className="sr-only">{label}</caption>
            <thead className="sticky top-0 z-10 bg-page">
              <tr>
                <th scope="col">{t('admin.analytics.chart.date')}</th>
                <th scope="col" className="text-right">
                  {valueLabel}
                </th>
                {hasPrevious && (
                  <th scope="col" className="text-right">
                    {t('admin.analytics.chart.legendPrevious')}
                  </th>
                )}
                {hasForecast && (
                  <th scope="col" className="text-right">
                    {t('admin.analytics.chart.legendForecast')}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.date}>
                  <th scope="row" className="whitespace-nowrap text-body-s text-primary">
                    {formatDayMonth(point.date)}
                  </th>
                  <td className="whitespace-nowrap text-right tabular-nums">
                    {hasValue(point.value) ? formatValue(point.value) : '—'}
                  </td>
                  {hasPrevious && (
                    <td className="whitespace-nowrap text-right tabular-nums">
                      {hasValue(point.previous) ? formatValue(point.previous) : '—'}
                    </td>
                  )}
                  {hasForecast && (
                    <td className="whitespace-nowrap text-right tabular-nums">
                      {hasValue(point.forecast)
                        ? t('admin.analytics.chart.forecastCell', {
                            value: formatValue(point.forecast),
                            low: formatValue(point.low),
                            high: formatValue(point.high),
                          })
                        : '—'}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default SalesChart
