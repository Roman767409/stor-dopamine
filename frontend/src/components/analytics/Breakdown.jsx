// Progress bar rows like "Top categories" of the old design (screenshot 43): the name, the amount
// and the share on the right, the bar, the units under it. The bar length is the share of the
// period revenue. Used by the seller list here and by CategoryBreakdown (with a color dot).
import { useTranslation } from 'react-i18next'
import { formatDp, formatNumber, formatPercent } from '../../utils/format'

function shareText(value) {
  return value === null || value === undefined ? '—' : formatPercent(value)
}

function barWidth(share) {
  return `${Math.min(100, Math.max(0, share ?? 0))}%`
}

// One row: spans only, because it also sits inside the category buttons.
// dot: CSS color of the matching chart segment; 'none' keeps the place with an empty ring.
export function BarRow({ name, revenue, share, units, dot = null }) {
  const { t } = useTranslation()
  return (
    <>
      <span className="flex justify-between gap-4 text-body-s">
        <span className="flex min-w-0 items-baseline gap-2">
          {dot && (
            <span
              className={`category-dot ${dot === 'none' ? 'is-empty' : ''}`}
              style={dot === 'none' ? undefined : { backgroundColor: dot }}
              aria-hidden="true"
            />
          )}
          <span className="min-w-0 font-bold break-words">{name}</span>
        </span>
        <span className="whitespace-nowrap text-secondary">
          {formatDp(revenue)} · {shareText(share)}
        </span>
      </span>
      <span className="progress-track block h-2" aria-hidden="true">
        <span className="progress-fill block" style={{ width: barWidth(share) }} />
      </span>
      <span className="text-micro text-secondary">
        {t('admin.analytics.unitsCount', { count: units, value: formatNumber(units) })}
      </span>
    </>
  )
}

// sellers: [{ seller (null = none), units, revenue, share_pct }]
export function SellerBars({ sellers }) {
  const { t } = useTranslation()
  return (
    <ul className="flex flex-col gap-5">
      {sellers.map((item) => (
        <li key={item.seller ?? '—'} className="flex flex-col gap-1.5">
          <BarRow
            name={item.seller ?? t('admin.analytics.breakdown.noSeller')}
            revenue={item.revenue}
            share={item.share_pct}
            units={item.units}
          />
        </li>
      ))}
    </ul>
  )
}
