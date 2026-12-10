// Inline SVG bar chart of daily savings (no chart libraries); redraws to the container width
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatDayMonth, formatDp, formatNumber } from '../utils/format'

const HEIGHT = 240
const PADDING = { top: 12, right: 8, bottom: 32, left: 64 }
const LABEL_EVERY_DAYS = 7

// label: accessible name of the chart; defaults to the savings dashboard wording
function SavingsChart({ data, label }) {
  // useTranslation also re-renders the chart when the language (and number format) changes
  const { t } = useTranslation()
  const containerRef = useRef(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const element = containerRef.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.floor(entry.contentRect.width))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const maxAmount = Math.max(0, ...data.map((day) => day.amount))
  const yMax = Math.max(1000, Math.ceil(maxAmount / 1000) * 1000)
  const plotWidth = Math.max(0, width - PADDING.left - PADDING.right)
  const plotHeight = HEIGHT - PADDING.top - PADDING.bottom
  const slot = data.length > 0 ? plotWidth / data.length : 0
  const barWidth = Math.max(2, slot * 0.6)
  const baseline = PADDING.top + plotHeight
  const yTicks = [0, yMax / 2, yMax]

  return (
    <div ref={containerRef} className="w-full">
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={label ?? t('dashboard.chartLabel', { count: data.length })}
          className="block"
        >
          {/* Y axis: grid lines and values */}
          {yTicks.map((tick) => {
            const y = baseline - (tick / yMax) * plotHeight
            return (
              <g key={tick}>
                <line
                  x1={PADDING.left}
                  x2={width - PADDING.right}
                  y1={y}
                  y2={y}
                  className={tick === 0 ? 'stroke-input' : 'stroke-input/25'}
                  strokeDasharray={tick === 0 ? undefined : '4 4'}
                />
                <text
                  x={PADDING.left - 8}
                  y={y}
                  dy="0.35em"
                  textAnchor="end"
                  className="fill-secondary text-micro"
                >
                  {formatNumber(tick)}
                </text>
              </g>
            )
          })}
          <text
            x={12}
            y={PADDING.top + plotHeight / 2}
            textAnchor="middle"
            transform={`rotate(-90 12 ${PADDING.top + plotHeight / 2})`}
            className="fill-secondary text-micro"
          >
            DP
          </text>

          {/* Bars; the transparent column makes the tooltip work on empty days too */}
          {data.map((day, index) => {
            const x = PADDING.left + index * slot
            const barHeight = (day.amount / yMax) * plotHeight
            return (
              <g key={day.date}>
                <title>{`${formatDayMonth(day.date)}: ${formatDp(day.amount)}`}</title>
                <rect x={x} y={PADDING.top} width={slot} height={plotHeight} fill="transparent" />
                {day.amount > 0 && (
                  <rect
                    x={x + (slot - barWidth) / 2}
                    y={baseline - barHeight}
                    width={barWidth}
                    height={barHeight}
                    rx={Math.min(4, barWidth / 2)}
                    className="fill-accent"
                  />
                )}
              </g>
            )
          })}

          {/* X axis: one date label per week */}
          {data.map((day, index) =>
            index % LABEL_EVERY_DAYS === 0 ? (
              <text
                key={day.date}
                x={PADDING.left + index * slot + slot / 2}
                y={HEIGHT - 10}
                textAnchor="middle"
                className="fill-secondary text-micro"
              >
                {formatDayMonth(day.date)}
              </text>
            ) : null
          )}
        </svg>
      )}
    </div>
  )
}

export default SavingsChart
