// Product table of the analytics page, styled like the admin products table (screenshot 34):
// a glass card that scrolls sideways inside when the screen is too narrow, rows with thin
// dividers, the ABC class as a badge. Sorting is done by the backend: a click on a sortable
// header calls onSort(field), the page sends sort/order to the API.
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { productHref } from '../../utils/analyticsLinks'
import { formatDp, formatLocalDate, formatNumber, formatPercent } from '../../utils/format'
import { focusRing } from '../../utils/styles'
import { Badge } from '../ui/Badge'
import AnalyticsIcon from './AnalyticsIcon'
import ChangeBadge from './ChangeBadge'

// Badge per ABC class: A solid accent, B soft accent, C neutral; the letter and the hidden
// text carry the meaning
const ABC_VARIANTS = { A: 'accent', B: 'soft', C: 'neutral' }

export function AbcBadge({ value }) {
  const { t } = useTranslation()
  const description = t(`admin.analytics.products.abc.${value}`)
  return (
    <Badge variant={ABC_VARIANTS[value] ?? 'neutral'} title={description} className="min-w-7">
      {value}
      <span className="sr-only">. {description}</span>
    </Badge>
  )
}

// field: API sort value or null when the column is not sortable
const COLUMNS = [
  { id: 'title', label: 'admin.analytics.products.columns.product' },
  { id: 'category', label: 'admin.analytics.products.columns.category' },
  { id: 'units', label: 'admin.analytics.products.columns.units', field: 'units', numeric: true },
  { id: 'revenue', label: 'admin.analytics.products.columns.revenue', field: 'revenue', numeric: true },
  { id: 'share', label: 'admin.analytics.products.columns.share', field: 'revenue', numeric: true },
  { id: 'profit', label: 'admin.analytics.products.columns.profit', field: 'profit', numeric: true },
  { id: 'margin', label: 'admin.analytics.products.columns.margin', numeric: true },
  { id: 'growth', label: 'admin.analytics.products.columns.growth', field: 'growth', numeric: true },
  { id: 'abc', label: 'admin.analytics.products.columns.abc' },
  { id: 'lastSale', label: 'admin.analytics.products.columns.lastSale' },
]

function SortHeader({ column, sort, order, onSort, disabled }) {
  const { t } = useTranslation()
  const isSorted = column.field && column.field === sort && column.id !== 'share'
  const align = column.numeric ? 'text-right' : ''
  const ariaSort = isSorted ? (order === 'asc' ? 'ascending' : 'descending') : undefined

  if (!column.field || disabled) {
    return (
      <th scope="col" className={`whitespace-nowrap ${align}`}>
        {t(column.label)}
      </th>
    )
  }
  return (
    <th scope="col" aria-sort={ariaSort} className={`whitespace-nowrap ${align}`}>
      <button
        type="button"
        onClick={() => onSort(column.field)}
        className={`inline-flex items-center gap-1 rounded-sm hover:text-primary ${
          isSorted ? 'font-bold text-primary' : ''
        } ${focusRing}`}
      >
        {t(column.label)}
        {isSorted ? (
          <AnalyticsIcon name={order === 'asc' ? 'up' : 'down'} className="h-3.5 w-3.5" />
        ) : (
          <span className="sr-only">{t('admin.analytics.products.sortBy')}</span>
        )}
      </button>
    </th>
  )
}

function ProductsTable({ items, sort, order, onSort, sortDisabled = false, caption }) {
  const { t } = useTranslation()
  const dash = (
    <span aria-label={t('admin.analytics.products.noCost')} title={t('admin.analytics.products.noCost')}>
      —
    </span>
  )

  return (
    // relative: the visually hidden texts (position: absolute) stay inside the scroll box
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      className={`glass relative overflow-x-auto rounded-3xl px-4 py-2 sm:px-6 ${focusRing}`}
    >
      <table className="admin-table min-w-[760px]">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {COLUMNS.map((column) => (
              <SortHeader
                key={column.id}
                column={column}
                sort={sort}
                order={order}
                onSort={onSort}
                disabled={sortDisabled}
              />
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.product_id}>
              <th scope="row" className="max-w-56 min-w-40 text-body-s font-bold text-primary">
                <Link
                  to={productHref(item)}
                  className={`break-words underline decoration-input underline-offset-4 hover:decoration-current rounded-sm ${focusRing} ${
                    item.is_active ? '' : 'text-secondary'
                  }`}
                >
                  {item.title}
                </Link>
                {!item.is_active && (
                  <span className="block text-micro font-normal text-secondary">{t('admin.products.inactive')}</span>
                )}
                {item.units === 0 && (
                  <span className="block text-micro font-normal text-secondary">
                    {t('admin.analytics.products.inCatalog', {
                      count: item.days_since_created,
                      value: formatNumber(item.days_since_created),
                    })}
                  </span>
                )}
              </th>
              <td className="text-secondary">{item.category?.name}</td>
              <td className="whitespace-nowrap text-right tabular-nums">{formatNumber(item.units)}</td>
              <td className="whitespace-nowrap text-right font-semibold tabular-nums">{formatDp(item.revenue)}</td>
              <td className="whitespace-nowrap text-right tabular-nums">
                {item.revenue_share_pct === null ? '—' : formatPercent(item.revenue_share_pct)}
              </td>
              <td className="whitespace-nowrap text-right tabular-nums">
                {item.profit === null ? dash : formatDp(item.profit)}
              </td>
              <td className="whitespace-nowrap text-right tabular-nums">
                {item.margin_pct === null ? dash : formatPercent(item.margin_pct)}
              </td>
              <td className="text-right">
                <ChangeBadge value={item.units_growth_pct} isNew={item.units_growth_pct === null && item.units > 0} />
              </td>
              <td>
                <AbcBadge value={item.abc_class} />
              </td>
              <td className="whitespace-nowrap text-secondary">
                {item.last_sold_at ? formatLocalDate(item.last_sold_at) : t('admin.analytics.products.never')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default ProductsTable
