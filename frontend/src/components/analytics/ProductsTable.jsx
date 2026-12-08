// Product table of the analytics page. Sorting is done by the backend: a click on a
// sortable header calls onSort(field), the page sends sort/order to the API.
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { productHref } from '../../utils/analyticsLinks'
import { formatDp, formatLocalDate, formatNumber, formatPercent } from '../../utils/format'
import { focusRing } from '../../utils/styles'
import AnalyticsIcon from './AnalyticsIcon'
import ChangeBadge from './ChangeBadge'

// Badge colors per ABC class; the letter and the hidden text carry the meaning
const ABC_STYLES = {
  A: 'bg-green-100 text-green-800 border-green-100',
  B: 'bg-gray-200 text-gray-800 border-gray-200',
  C: 'bg-white text-gray-600 border-gray-300',
}

export function AbcBadge({ value }) {
  const { t } = useTranslation()
  const description = t(`admin.analytics.products.abc.${value}`)
  return (
    <span
      title={description}
      className={`inline-flex items-center justify-center w-7 h-7 rounded-full border text-xs font-bold ${ABC_STYLES[value] ?? ABC_STYLES.C}`}
    >
      {value}
      <span className="sr-only">. {description}</span>
    </span>
  )
}

const linkClass = `underline underline-offset-2 hover:text-gray-600 rounded ${focusRing}`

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
  const align = column.numeric ? 'text-right' : 'text-left'
  const ariaSort = isSorted ? (order === 'asc' ? 'ascending' : 'descending') : undefined

  if (!column.field || disabled) {
    return (
      <th scope="col" className={`py-3 px-2 font-medium ${align}`}>
        {t(column.label)}
      </th>
    )
  }
  return (
    <th scope="col" aria-sort={ariaSort} className={`py-3 px-2 font-medium ${align}`}>
      <button
        type="button"
        onClick={() => onSort(column.field)}
        className={`inline-flex items-center gap-1 rounded hover:text-gray-900 ${isSorted ? 'text-gray-900 font-semibold' : ''} ${focusRing}`}
      >
        {t(column.label)}
        {isSorted ? (
          <AnalyticsIcon name={order === 'asc' ? 'up' : 'down'} className="w-3.5 h-3.5" />
        ) : (
          <span className="sr-only">{t('admin.analytics.products.sortBy')}</span>
        )}
      </button>
    </th>
  )
}

function ProductsTable({ items, sort, order, onSort, sortDisabled = false, caption }) {
  const { t } = useTranslation()
  const dash = <span aria-label={t('admin.analytics.products.noCost')} title={t('admin.analytics.products.noCost')}>—</span>

  return (
    // relative: the visually hidden texts (position: absolute) stay inside the scroll box
    <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full min-w-[760px] text-sm text-left">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-gray-200 text-xs text-gray-600">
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
            <tr key={item.product_id} className="border-b border-gray-200 align-top">
              <th scope="row" className="py-3 px-2 font-medium text-left max-w-[220px]">
                <Link to={productHref(item)} className={`break-words ${linkClass}`}>
                  {item.title}
                </Link>
                {!item.is_active && (
                  <span className="block text-xs font-normal text-gray-600">
                    {t('admin.products.inactive')}
                  </span>
                )}
                {item.units === 0 && (
                  <span className="block text-xs font-normal text-gray-600">
                    {t('admin.analytics.products.inCatalog', {
                      count: item.days_since_created,
                      value: formatNumber(item.days_since_created),
                    })}
                  </span>
                )}
              </th>
              <td className="py-3 px-2 text-gray-600">{item.category?.name}</td>
              <td className="py-3 px-2 text-right whitespace-nowrap">{formatNumber(item.units)}</td>
              <td className="py-3 px-2 text-right whitespace-nowrap">{formatDp(item.revenue)}</td>
              <td className="py-3 px-2 text-right whitespace-nowrap">
                {item.revenue_share_pct === null ? '—' : formatPercent(item.revenue_share_pct)}
              </td>
              <td className="py-3 px-2 text-right whitespace-nowrap">
                {item.profit === null ? dash : formatDp(item.profit)}
              </td>
              <td className="py-3 px-2 text-right whitespace-nowrap">
                {item.margin_pct === null ? dash : formatPercent(item.margin_pct)}
              </td>
              <td className="py-3 px-2 text-right">
                <ChangeBadge
                  value={item.units_growth_pct}
                  isNew={item.units_growth_pct === null && item.units > 0}
                />
              </td>
              <td className="py-3 px-2">
                <AbcBadge value={item.abc_class} />
              </td>
              <td className="py-3 px-2 whitespace-nowrap text-gray-600">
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
