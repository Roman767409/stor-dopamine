// Revenue by category (donut) and by seller (horizontal bars), plain SVG/HTML
import { useTranslation } from 'react-i18next'
import { formatDp, formatNumber, formatPercent } from '../../utils/format'
import { focusRing } from '../../utils/styles'

const SIZE = 180
const OUTER = 84
const INNER = 54
const COLORS = 6

function categoryColor(index) {
  return `var(--chart-cat-${(index % COLORS) + 1})`
}

// Donut segment from angle a0 to a1 (radians, 0 = top, clockwise)
function arcPath(a0, a1) {
  const c = SIZE / 2
  const point = (radius, angle) => [c + radius * Math.sin(angle), c - radius * Math.cos(angle)]
  const large = a1 - a0 > Math.PI ? 1 : 0
  const [x0, y0] = point(OUTER, a0)
  const [x1, y1] = point(OUTER, a1)
  const [x2, y2] = point(INNER, a1)
  const [x3, y3] = point(INNER, a0)
  return `M${x0},${y0}A${OUTER},${OUTER} 0 ${large} 1 ${x1},${y1}L${x2},${y2}A${INNER},${INNER} 0 ${large} 0 ${x3},${y3}Z`
}

// categories: [{ category_id, name, units, revenue, share_pct }];
// selectedId / onSelect: the category filter of the products table
export function CategoryDonut({ categories, selectedId, onSelect }) {
  const { t } = useTranslation()
  const total = categories.reduce((sum, item) => sum + item.revenue, 0)
  const withSales = categories.filter((item) => item.revenue > 0)
  const summary = t('admin.analytics.breakdown.categoriesLabel', {
    list: withSales.map((item) => `${item.name} ${formatPercent(item.share_pct)}`).join(', ') || '—',
  })

  // Each segment starts where the previous one ends
  const segments = withSales.reduce((list, item) => {
    const a0 = list.length > 0 ? list[list.length - 1].a1 : 0
    return [...list, { item, a0, a1: a0 + (item.revenue / total) * 2 * Math.PI }]
  }, [])

  return (
    <div className="flex flex-col items-center gap-6">
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={summary} className="shrink-0">
        <circle cx={SIZE / 2} cy={SIZE / 2} r={(OUTER + INNER) / 2} fill="none" strokeWidth={OUTER - INNER} style={{ stroke: 'var(--chart-grid)' }} />
        {segments.map(({ item, a0, a1 }) => {
          const index = categories.indexOf(item)
          const dimmed = selectedId !== null && selectedId !== item.category_id
          return a1 - a0 >= 2 * Math.PI - 1e-6 ? (
            <circle
              key={item.category_id}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={(OUTER + INNER) / 2}
              fill="none"
              strokeWidth={OUTER - INNER}
              style={{ stroke: categoryColor(index) }}
              opacity={dimmed ? 0.35 : 1}
            />
          ) : (
            <path key={item.category_id} d={arcPath(a0, a1)} style={{ fill: categoryColor(index) }} opacity={dimmed ? 0.35 : 1} />
          )
        })}
        <text x={SIZE / 2} y={SIZE / 2 - 6} textAnchor="middle" className="text-xs" style={{ fill: 'var(--chart-axis)' }}>
          {t('admin.analytics.breakdown.total')}
        </text>
        <text x={SIZE / 2} y={SIZE / 2 + 12} textAnchor="middle" className="text-sm font-bold" style={{ fill: 'var(--chart-actual)' }}>
          {formatNumber(Math.round(total))}
        </text>
      </svg>

      <ul className="flex-1 w-full flex flex-col gap-1">
        {categories.map((item, index) => {
          const selected = selectedId === item.category_id
          return (
            <li key={item.category_id}>
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onSelect(selected ? null : item.category_id)}
                className={`w-full flex items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-gray-100 ${selected ? 'bg-gray-100 font-semibold' : ''} ${focusRing}`}
              >
                <span className="w-3 h-3 rounded-sm shrink-0" style={{ background: categoryColor(index) }} aria-hidden="true" />
                <span className="flex-1 min-w-0 break-words">{item.name}</span>
                <span className="text-right whitespace-nowrap">
                  <span className="block">{formatDp(item.revenue)}</span>
                  <span className="block text-xs text-gray-600">
                    {item.share_pct === null ? '—' : formatPercent(item.share_pct)} ·{' '}
                    {t('admin.analytics.unitsCount', { count: item.units, value: formatNumber(item.units) })}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

// sellers: [{ seller (null = none), units, revenue, share_pct }]
export function SellerBars({ sellers }) {
  const { t } = useTranslation()
  const max = Math.max(0, ...sellers.map((item) => item.revenue))
  return (
    <ul className="flex flex-col gap-4">
      {sellers.map((item) => (
        <li key={item.seller ?? '—'} className="flex flex-col gap-1 text-sm">
          <div className="flex justify-between gap-4">
            <span className="font-medium min-w-0 break-words">
              {item.seller ?? t('admin.analytics.breakdown.noSeller')}
            </span>
            <span className="text-gray-600 whitespace-nowrap">
              {formatDp(item.revenue)} · {item.share_pct === null ? '—' : formatPercent(item.share_pct)}
            </span>
          </div>
          <div className="h-2 rounded-full" style={{ background: 'var(--chart-grid)' }} aria-hidden="true">
            <div
              className="h-2 rounded-full"
              style={{ width: `${max > 0 ? (item.revenue / max) * 100 : 0}%`, background: 'var(--chart-forecast)' }}
            />
          </div>
          <span className="text-xs text-gray-600">
            {t('admin.analytics.unitsCount', { count: item.units, value: formatNumber(item.units) })}
          </span>
        </li>
      ))}
    </ul>
  )
}
