// Revenue by category and by seller as progress bars, like "Top categories" of the old design
// (screenshot 43): the name, the amount and the share on the right, the bar, the units under it.
// The bar length is the share of the period revenue.
import { useTranslation } from 'react-i18next'
import { formatDp, formatNumber, formatPercent } from '../../utils/format'

function shareText(value) {
  return value === null || value === undefined ? '—' : formatPercent(value)
}

function barWidth(share) {
  return `${Math.min(100, Math.max(0, share ?? 0))}%`
}

// One row: spans only, because it also sits inside the category buttons
function BarRow({ name, revenue, share, units }) {
  const { t } = useTranslation()
  return (
    <>
      <span className="flex justify-between gap-4 text-body-s">
        <span className="min-w-0 font-bold break-words">{name}</span>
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

// categories: [{ category_id, name, units, revenue, share_pct }];
// selectedId / onSelect: the category filter of the products table (a row is a toggle)
export function CategoryBars({ categories, selectedId, onSelect }) {
  return (
    <ul className="-mx-3 flex flex-col gap-1">
      {categories.map((item) => {
        const selected = selectedId === item.category_id
        return (
          <li key={item.category_id}>
            <button
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(selected ? null : item.category_id)}
              className="bar-option"
            >
              <BarRow name={item.name} revenue={item.revenue} share={item.share_pct} units={item.units} />
            </button>
          </li>
        )
      })}
    </ul>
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
