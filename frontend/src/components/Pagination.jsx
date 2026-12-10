// Catalog pagination (screenshots 03-05): round previous / next buttons, page numbers with
// "…" gaps; the current page is the active pill (aria-current="page").
import { useTranslation } from 'react-i18next'
import IconButton from './ui/IconButton'
import { IconChevronLeft, IconChevronRight } from './ui/icons'

// Pages to show: all of them up to 7, otherwise the first, the last and two around the current
function pageItems(page, totalPages) {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1)
  const items = [1]
  const start = Math.max(2, Math.min(page - 1, totalPages - 4))
  const end = Math.min(totalPages - 1, Math.max(page + 1, 5))
  if (start > 2) items.push('gap-start')
  for (let number = start; number <= end; number += 1) items.push(number)
  if (end < totalPages - 1) items.push('gap-end')
  items.push(totalPages)
  return items
}

function Pagination({ page, totalPages, onChange, className = '' }) {
  const { t } = useTranslation()
  if (totalPages <= 1) return null

  return (
    <nav aria-label={t('common.pagination')} className={`flex items-center justify-center gap-2 ${className}`}>
      <IconButton
        label={t('common.previous')}
        icon={<IconChevronLeft />}
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
      />
      <ul className="flex flex-wrap items-center justify-center gap-1">
        {pageItems(page, totalPages).map((item) =>
          typeof item === 'number' ? (
            <li key={item}>
              <button
                type="button"
                className="page-btn"
                aria-label={t('common.pageOf', { page: item, total: totalPages })}
                aria-current={item === page ? 'page' : undefined}
                onClick={() => item !== page && onChange(item)}
              >
                {item}
              </button>
            </li>
          ) : (
            <li key={item} aria-hidden="true" className="px-1 text-secondary">
              …
            </li>
          ),
        )}
      </ul>
      <IconButton
        label={t('common.next')}
        icon={<IconChevronRight />}
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
      />
    </nav>
  )
}

export default Pagination
