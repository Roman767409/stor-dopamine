// "Revenue by category" card body: a donut chart (plain SVG) over the progress bar rows.
//
// - Segments: categories with sales, largest first; from the 6th one on they merge into
//   "Other". No sales at all: an empty gray ring with "0 DP". The total of the period is in
//   the middle. Colors are the --color-chart-* tokens of the theme (the first is the accent);
//   the same color is a dot next to the category name in the rows.
// - Hover or focus on a segment highlights it and its row, and the other way round. A segment
//   is a toggle button like its row: it filters the products table (aria-pressed).
// - Rows of categories without sales are folded under "Show all (N)".
// - Accessibility: the drawing is role="img" with the total and the largest shares; the
//   segment buttons are a separate layer over it; "Show as table" lists every category.
//   The ring turns in when it comes into view, without motion for prefers-reduced-motion.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import useReveal from '../../hooks/useReveal'
import { formatDp, formatNumber, formatPercent } from '../../utils/format'
import { focusRing } from '../../utils/styles'
import Button from '../ui/Button'
import { BarRow } from './Breakdown'

const SIZE = 200
const OUTER = 96
const INNER = 66
const CENTER = SIZE / 2
// Gap between two segments, in px along the ring
const GAP = 3
const MAX_SEGMENTS = 6
// Largest categories named in the chart summary
const SUMMARY_COUNT = 3
const OTHER = 'other'

function segmentColor(index) {
  return `var(--color-chart-${index + 1})`
}

function point(radius, angle) {
  return [CENTER + radius * Math.sin(angle), CENTER - radius * Math.cos(angle)]
}

// Ring segment from angle a0 to a1 (radians, 0 = top, clockwise), the gap cut on both sides
function segmentPath(a0, a1) {
  const outerCut = Math.min(GAP / OUTER / 2, (a1 - a0) / 4)
  const innerCut = Math.min(GAP / INNER / 2, (a1 - a0) / 4)
  const large = a1 - a0 - 2 * outerCut > Math.PI ? 1 : 0
  const [x0, y0] = point(OUTER, a0 + outerCut)
  const [x1, y1] = point(OUTER, a1 - outerCut)
  const [x2, y2] = point(INNER, a1 - innerCut)
  const [x3, y3] = point(INNER, a0 + innerCut)
  const f = (value) => value.toFixed(2)
  return `M${f(x0)},${f(y0)}A${OUTER},${OUTER} 0 ${large} 1 ${f(x1)},${f(y1)}L${f(x2)},${f(y2)}A${INNER},${INNER} 0 ${large} 0 ${f(x3)},${f(y3)}Z`
}

// A whole ring (one segment, or the empty state)
const RING_PATH = `M${CENTER},${CENTER - OUTER}A${OUTER},${OUTER} 0 1 1 ${CENTER - 0.01},${CENTER - OUTER}ZM${CENTER},${
  CENTER - INNER
}A${INNER},${INNER} 0 1 0 ${CENTER + 0.01},${CENTER - INNER}Z`

function shareText(value) {
  return value === null || value === undefined ? '—' : formatPercent(value)
}

// Smaller digits for longer totals, so they fit into the hole of the ring
function totalSizeClass(text) {
  if (text.length <= 8) return 'text-h4'
  if (text.length <= 11) return 'text-[16px] leading-5'
  return 'text-[13px] leading-4'
}

// categories: summary.categories [{ category_id, name, units, revenue, share_pct }];
// selectedId / onSelect: the category filter of the products table
function CategoryBreakdown({ categories, selectedId, onSelect }) {
  const { t } = useTranslation()
  // Segment under the pointer or the keyboard focus (a category id or OTHER), on the ring or a row
  const [highlight, setHighlight] = useState(null)
  const [showAll, setShowAll] = useState(false)
  const [showTable, setShowTable] = useState(false)
  const [revealRef, revealed] = useReveal()

  const sorted = [...categories].sort((a, b) => b.revenue - a.revenue || a.name.localeCompare(b.name))
  const withSales = sorted.filter((item) => item.revenue > 0)
  const withoutSales = sorted.filter((item) => !(item.revenue > 0))
  const total = withSales.reduce((sum, item) => sum + item.revenue, 0)

  // Own segments and the merged rest
  const merge = withSales.length > MAX_SEGMENTS
  const own = merge ? withSales.slice(0, MAX_SEGMENTS - 1) : withSales
  const rest = merge ? withSales.slice(MAX_SEGMENTS - 1) : []
  const segments = own.map((item, index) => ({
    key: item.category_id,
    name: item.name,
    revenue: item.revenue,
    share: item.share_pct,
    color: segmentColor(index),
  }))
  if (rest.length > 0) {
    const revenue = rest.reduce((sum, item) => sum + item.revenue, 0)
    segments.push({
      key: OTHER,
      name: t('admin.analytics.breakdown.other', { number: rest.length }),
      revenue,
      share: total > 0 ? (revenue / total) * 100 : null,
      color: 'var(--color-chart-other)',
    })
  }
  // Each segment starts where the previous one ends
  let angle = 0
  for (const segment of segments) {
    segment.a0 = angle
    angle += total > 0 ? (segment.revenue / total) * 2 * Math.PI : 0
    segment.a1 = angle
  }

  const restIds = new Set(rest.map((item) => item.category_id))
  const segmentKeyOf = (id) => (restIds.has(id) ? OTHER : segments.some((segment) => segment.key === id) ? id : null)
  const colorOf = (id) => segments.find((segment) => segment.key === segmentKeyOf(id))?.color ?? 'none'

  const totalText = formatDp(Math.round(total))
  const summary =
    total > 0
      ? t('admin.analytics.breakdown.donutLabel', {
          total: formatDp(total),
          list: segments
            .slice(0, SUMMARY_COUNT)
            .map((segment) => `${segment.name} ${shareText(segment.share)}`)
            .join(', '),
        })
      : t('admin.analytics.breakdown.donutEmpty', { total: formatDp(0) })

  // A segment or a row is lit while it (or its partner) is hovered or focused; with a chosen
  // category and nothing hovered the others are dimmed
  function segmentState(key) {
    if (highlight !== null) return highlight === key ? 'is-active' : 'is-dimmed'
    if (selectedId !== null && selectedId !== undefined) return key === selectedId ? '' : 'is-dimmed'
    return ''
  }

  const hover = (key) => ({
    onMouseEnter: () => setHighlight(key),
    onMouseLeave: () => setHighlight(null),
    onFocus: () => setHighlight(key),
    onBlur: () => setHighlight(null),
  })

  function toggle(id) {
    onSelect(selectedId === id ? null : id)
  }

  // Rows: categories with sales; the rest folded (a chosen one stays visible)
  const rows = showAll ? sorted : [...withSales, ...withoutSales.filter((item) => item.category_id === selectedId)]

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-3">
        <div
          ref={revealRef}
          className={`donut relative ${revealed ? 'is-revealed' : ''}`}
          style={{ width: SIZE, height: SIZE }}
        >
          <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={summary} className="donut-ring block">
            {total > 0 ? (
              segments.map((segment) => (
                <path
                  key={segment.key}
                  d={segments.length === 1 ? RING_PATH : segmentPath(segment.a0, segment.a1)}
                  fillRule="evenodd"
                  className={`donut-segment ${segmentState(segment.key)}`}
                  style={{ fill: segment.color }}
                />
              ))
            ) : (
              <path d={RING_PATH} fillRule="evenodd" style={{ fill: 'var(--color-chart-empty)' }} />
            )}
          </svg>

          {/* Pointer and keyboard layer: the same shapes, transparent; categories are toggles */}
          {total > 0 && (
            <svg
              width={SIZE}
              height={SIZE}
              viewBox={`0 0 ${SIZE} ${SIZE}`}
              role="group"
              aria-label={t('admin.analytics.breakdown.segments')}
              className="absolute inset-0"
            >
              {segments.map((segment) => {
                const d = segments.length === 1 ? RING_PATH : segmentPath(segment.a0, segment.a1)
                if (segment.key === OTHER) {
                  // Several categories: no single filter, only the highlight
                  return <path key={segment.key} d={d} fillRule="evenodd" className="donut-hit" aria-hidden="true" {...hover(OTHER)} />
                }
                const selected = selectedId === segment.key
                return (
                  <path
                    key={segment.key}
                    d={d}
                    fillRule="evenodd"
                    role="button"
                    tabIndex={0}
                    aria-pressed={selected}
                    aria-label={t('admin.analytics.breakdown.segmentLabel', {
                      name: segment.name,
                      amount: formatDp(segment.revenue),
                      share: shareText(segment.share),
                    })}
                    className="donut-hit is-button"
                    {...hover(segment.key)}
                    onClick={() => toggle(segment.key)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        toggle(segment.key)
                      }
                    }}
                  />
                )
              })}
            </svg>
          )}

          {/* The total in the hole of the ring */}
          <div className="pointer-events-none absolute inset-0 grid place-content-center text-center" aria-hidden="true">
            <span className={`font-heading font-bold ${total > 0 ? 'text-accent' : 'text-primary'} ${totalSizeClass(totalText)}`}>
              {totalText}
            </span>
            <span className="text-caption text-secondary">{t('common.total')}</span>
          </div>
        </div>
        {total === 0 && <p className="text-body-s text-secondary">{t('admin.analytics.breakdown.empty')}</p>}
      </div>

      {rows.length > 0 && (
        <ul className="-mx-3 flex flex-col gap-1">
          {rows.map((item) => {
            const selected = selectedId === item.category_id
            const key = segmentKeyOf(item.category_id)
            const lit = highlight !== null && highlight === key
            return (
              <li key={item.category_id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggle(item.category_id)}
                  className={`bar-option ${lit ? 'is-highlighted' : ''}`}
                  {...hover(key)}
                >
                  <BarRow
                    name={item.name}
                    revenue={item.revenue}
                    share={item.share_pct}
                    units={item.units}
                    dot={colorOf(item.category_id)}
                  />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <div className="flex flex-wrap gap-3">
        {withoutSales.length > 0 && (
          <Button variant="secondary" size="s" aria-expanded={showAll} onClick={() => setShowAll((value) => !value)}>
            {showAll
              ? t('admin.analytics.products.showLess')
              : t('admin.analytics.products.showAll', { count: sorted.length })}
          </Button>
        )}
        {sorted.length > 0 && (
          <Button variant="secondary" size="s" aria-expanded={showTable} onClick={() => setShowTable((value) => !value)}>
            {showTable ? t('admin.analytics.chart.hideTable') : t('admin.analytics.chart.showTable')}
          </Button>
        )}
      </div>

      {showTable && (
        <div
          role="region"
          aria-label={t('admin.analytics.breakdown.categories')}
          tabIndex={0}
          className={`glass relative overflow-x-auto rounded-2xl px-4 ${focusRing}`}
        >
          <table className="admin-table">
            <caption className="sr-only">{summary}</caption>
            <thead>
              <tr>
                <th scope="col">{t('admin.analytics.products.columns.category')}</th>
                <th scope="col" className="text-right">
                  {t('admin.analytics.products.columns.revenue')}
                </th>
                <th scope="col" className="text-right">
                  {t('admin.analytics.products.columns.share')}
                </th>
                <th scope="col" className="text-right">
                  {t('admin.analytics.products.columns.units')}
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((item) => (
                <tr key={item.category_id}>
                  <th scope="row" className="text-body-s text-primary">
                    {item.name}
                  </th>
                  <td className="whitespace-nowrap text-right tabular-nums">{formatDp(item.revenue)}</td>
                  <td className="whitespace-nowrap text-right tabular-nums">{shareText(item.share_pct)}</td>
                  <td className="whitespace-nowrap text-right tabular-nums">{formatNumber(item.units)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default CategoryBreakdown
