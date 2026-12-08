// Daily sales line chart in plain SVG (no chart library): the period, an optional
// previous period (dashed gray) and an optional forecast (dashed, with its likely range
// as a band). Redraws to the container width.
//
// Accessibility: the SVG is role="img" with a summary; a focusable layer over it is a
// slider (arrow keys, Home, End) that moves the tooltip day by day and announces the
// values; "Show as table" lists every point.
import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatCompact, formatDayMonth } from '../../utils/format'
import { btnSmall, focusRing } from '../../utils/styles'

const HEIGHT = 260
const PADDING = { top: 16, right: 12, bottom: 30, left: 48 }
const MIN_LABEL_GAP = 64

// Round axis maximum: 1, 2, 2.5 or 5 times a power of ten
function niceMax(value) {
  if (!(value > 0)) return 1
  const power = 10 ** Math.floor(Math.log10(value))
  for (const step of [1, 2, 2.5, 5, 10]) {
    if (step * power >= value) return step * power
  }
  return 10 * power
}

// SVG path through the points that have a value; a gap starts a new segment
function linePath(points, key, x, y) {
  let path = ''
  let drawing = false
  points.forEach((point, index) => {
    const value = point[key]
    if (value === null || value === undefined) {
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
  const hasPrevious = points.some((point) => point.previous !== null && point.previous !== undefined)
  const hasForecast = points.some((point) => point.forecast !== null && point.forecast !== undefined)
  const plotWidth = Math.max(0, width - PADDING.left - PADDING.right)
  const plotHeight = HEIGHT - PADDING.top - PADDING.bottom
  const allValues = points
    .flatMap((point) => [point.value, point.previous, point.forecast, point.high])
    .filter((value) => Number.isFinite(value))
  const yMax = niceMax(Math.max(0, ...allValues))
  const x = (index) => PADDING.left + (count <= 1 ? plotWidth / 2 : (index * plotWidth) / (count - 1))
  const y = (value) => PADDING.top + plotHeight - (value / yMax) * plotHeight
  const baseline = PADDING.top + plotHeight

  // The forecast line starts at the last real point, so the two lines join
  const firstForecast = points.findIndex((point) => point.forecast !== null && point.forecast !== undefined)
  let forecastPath = ''
  let bandPath = ''
  if (firstForecast >= 0) {
    const forecastPoints = points
      .map((point, index) => ({ ...point, index }))
      .filter((point) => point.forecast !== null && point.forecast !== undefined)
    const join = points
      .slice(0, firstForecast)
      .map((point, index) => ({ ...point, index }))
      .filter((point) => point.value !== null && point.value !== undefined)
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
    if (point.value !== null && point.value !== undefined) {
      parts.push(`${valueLabel}: ${formatValue(point.value)}`)
    }
    if (point.previous !== null && point.previous !== undefined) {
      parts.push(
        t('admin.analytics.chart.previousValue', {
          date: formatDayMonth(point.previousDate),
          value: formatValue(point.previous),
        })
      )
    }
    if (point.forecast !== null && point.forecast !== undefined) {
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

  // Index of the day under the pointer
  function indexAt(clientX) {
    const rect = containerRef.current.getBoundingClientRect()
    const offset = clientX - rect.left - PADDING.left
    if (count <= 1) return 0
    return Math.min(count - 1, Math.max(0, Math.round((offset / plotWidth) * (count - 1))))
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
  const lastReal = points.findLastIndex((point) => point.value !== null && point.value !== undefined)
  const activePoint = active === null ? null : points[active]
  const tooltipLeft = active === null ? 0 : x(active)
  const tooltipOnRight = tooltipLeft < width / 2

  return (
    <div className="flex flex-col gap-3">
      <div ref={containerRef} className="relative w-full">
        {width > 0 && (
          <>
            <svg width={width} height={HEIGHT} role="img" aria-label={label} className="block">
              {yTicks.map((tick) => (
                <g key={tick}>
                  <line
                    x1={PADDING.left}
                    x2={width - PADDING.right}
                    y1={y(tick)}
                    y2={y(tick)}
                    style={{ stroke: tick === 0 ? 'var(--chart-guide)' : 'var(--chart-grid)' }}
                  />
                  <text
                    x={PADDING.left - 6}
                    y={y(tick)}
                    dy="0.35em"
                    textAnchor="end"
                    className="text-xs"
                    style={{ fill: 'var(--chart-axis)' }}
                  >
                    {formatCompact(tick)}
                  </text>
                </g>
              ))}

              {firstForecast >= 0 && (
                <g>
                  <line
                    x1={x(firstForecast)}
                    x2={x(firstForecast)}
                    y1={PADDING.top}
                    y2={baseline}
                    strokeDasharray="2 4"
                    style={{ stroke: 'var(--chart-guide)' }}
                  />
                  <path d={bandPath} style={{ fill: 'var(--chart-band)' }} opacity={0.8} />
                </g>
              )}

              {hasPrevious && (
                <path
                  d={linePath(points, 'previous', x, y)}
                  fill="none"
                  strokeWidth={1.5}
                  strokeDasharray="2 3"
                  style={{ stroke: 'var(--chart-previous)' }}
                />
              )}
              <path
                d={linePath(points, 'value', x, y)}
                fill="none"
                strokeWidth={2}
                strokeLinejoin="round"
                style={{ stroke: 'var(--chart-actual)' }}
              />
              {forecastPath && (
                <path
                  d={forecastPath}
                  fill="none"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  style={{ stroke: 'var(--chart-forecast)' }}
                />
              )}

              {activePoint && (
                <g>
                  <line
                    x1={x(active)}
                    x2={x(active)}
                    y1={PADDING.top}
                    y2={baseline}
                    style={{ stroke: 'var(--chart-guide)' }}
                  />
                  {['value', 'previous', 'forecast'].map((key) =>
                    activePoint[key] !== null && activePoint[key] !== undefined ? (
                      <circle
                        key={key}
                        cx={x(active)}
                        cy={y(activePoint[key])}
                        r={4}
                        strokeWidth={2}
                        style={{
                          fill: 'var(--color-white, #fff)',
                          stroke:
                            key === 'value'
                              ? 'var(--chart-actual)'
                              : key === 'previous'
                                ? 'var(--chart-previous)'
                                : 'var(--chart-forecast)',
                        }}
                      />
                    ) : null
                  )}
                </g>
              )}

              {points.map((point, index) =>
                index % labelStep === 0 ? (
                  <text
                    key={point.date}
                    x={x(index)}
                    y={HEIGHT - 8}
                    textAnchor={index === 0 ? 'start' : 'middle'}
                    className="text-xs"
                    style={{ fill: 'var(--chart-axis)' }}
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
              className={`absolute inset-0 rounded-lg touch-pan-y ${focusRing}`}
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
                className="pointer-events-none absolute top-1 z-10 max-w-[70%] rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs shadow-sm"
                style={
                  tooltipOnRight
                    ? { left: Math.min(tooltipLeft + 10, width - 160) }
                    : { right: Math.max(width - tooltipLeft + 10, 0) }
                }
                aria-hidden="true"
              >
                <p className="font-semibold">{formatDayMonth(activePoint.date)}</p>
                {activePoint.value !== null && activePoint.value !== undefined && (
                  <p>
                    {valueLabel}: {formatValue(activePoint.value)}
                  </p>
                )}
                {activePoint.previous !== null && activePoint.previous !== undefined && (
                  <p className="text-gray-600">
                    {t('admin.analytics.chart.previousValue', {
                      date: formatDayMonth(activePoint.previousDate),
                      value: formatValue(activePoint.previous),
                    })}
                  </p>
                )}
                {activePoint.forecast !== null && activePoint.forecast !== undefined && (
                  <p className="text-gray-600">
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
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600">
          <li className="flex items-center gap-1.5">
            <svg width="20" height="8" aria-hidden="true">
              <line x1="0" x2="20" y1="4" y2="4" strokeWidth="2" style={{ stroke: 'var(--chart-actual)' }} />
            </svg>
            {t('admin.analytics.chart.legendActual')}
          </li>
          {hasPrevious && (
            <li className="flex items-center gap-1.5">
              <svg width="20" height="8" aria-hidden="true">
                <line x1="0" x2="20" y1="4" y2="4" strokeWidth="1.5" strokeDasharray="2 3" style={{ stroke: 'var(--chart-previous)' }} />
              </svg>
              {t('admin.analytics.chart.legendPrevious')}
            </li>
          )}
          {hasForecast && (
            <li className="flex items-center gap-1.5">
              <svg width="20" height="12" aria-hidden="true">
                <rect x="0" y="0" width="20" height="12" style={{ fill: 'var(--chart-band)' }} />
                <line x1="0" x2="20" y1="6" y2="6" strokeWidth="2" strokeDasharray="6 4" style={{ stroke: 'var(--chart-forecast)' }} />
              </svg>
              {t('admin.analytics.chart.legendForecast')}
            </li>
          )}
        </ul>
        <button
          type="button"
          className={btnSmall}
          aria-expanded={showTable}
          aria-controls={tableId}
          onClick={() => setShowTable((value) => !value)}
        >
          {showTable ? t('admin.analytics.chart.hideTable') : t('admin.analytics.chart.showTable')}
        </button>
      </div>

      {showTable && (
        <div id={tableId} className="relative max-h-80 overflow-auto rounded-lg border border-gray-200" tabIndex={0} role="region" aria-label={label}>
          <table className="w-full text-sm text-left">
            <caption className="sr-only">{label}</caption>
            <thead className="sticky top-0 bg-white text-xs text-gray-600 border-b border-gray-200">
              <tr>
                <th scope="col" className="py-2 px-3 font-medium">{t('admin.analytics.chart.date')}</th>
                <th scope="col" className="py-2 px-3 font-medium text-right">{valueLabel}</th>
                {hasPrevious && (
                  <th scope="col" className="py-2 px-3 font-medium text-right">{t('admin.analytics.chart.legendPrevious')}</th>
                )}
                {hasForecast && (
                  <th scope="col" className="py-2 px-3 font-medium text-right">{t('admin.analytics.chart.legendForecast')}</th>
                )}
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.date} className="border-b border-gray-200 last:border-b-0">
                  <th scope="row" className="py-1.5 px-3 font-normal whitespace-nowrap">{formatDayMonth(point.date)}</th>
                  <td className="py-1.5 px-3 text-right whitespace-nowrap">
                    {point.value === null || point.value === undefined ? '—' : formatValue(point.value)}
                  </td>
                  {hasPrevious && (
                    <td className="py-1.5 px-3 text-right whitespace-nowrap">
                      {point.previous === null || point.previous === undefined ? '—' : formatValue(point.previous)}
                    </td>
                  )}
                  {hasForecast && (
                    <td className="py-1.5 px-3 text-right whitespace-nowrap">
                      {point.forecast === null || point.forecast === undefined
                        ? '—'
                        : t('admin.analytics.chart.forecastCell', {
                            value: formatValue(point.forecast),
                            low: formatValue(point.low),
                            high: formatValue(point.high),
                          })}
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
