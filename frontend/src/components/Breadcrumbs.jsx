// Breadcrumb trail in Caption (DESIGN.md, section 7): [{ label, to? }], the last item is the
// current page (aria-current, no link).
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { IconChevronRight } from './ui/icons'

function Breadcrumbs({ items, className = '' }) {
  const { t } = useTranslation()
  const lastIndex = items.length - 1
  return (
    <nav aria-label={t('common.breadcrumb')} className={`breadcrumbs text-caption text-secondary ${className}`}>
      <ol>
        {items.map((crumb, index) => (
          <li key={`${index}-${crumb.label}`} className="flex items-center gap-1">
            {index > 0 && <IconChevronRight size={12} className="shrink-0" />}
            {crumb.to && index < lastIndex ? (
              <Link to={crumb.to}>{crumb.label}</Link>
            ) : (
              <span aria-current={index === lastIndex ? 'page' : undefined}>{crumb.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}

export default Breadcrumbs
