// Page title block (DESIGN.md, section 7): breadcrumbs (Caption) at y100, H1 at y136 and the
// content from y212 on the 1440 canvas, i.e. 33px under the header bar, 18px between the
// breadcrumbs and the title, 32px under the title. Tighter on phones.
//
// breadcrumbs: [{ label, to? }]; the last item is the current page. Without them the trail
// is Home › title. `subtitle` goes under the title (e.g. "3 items"), `actions` to its right.
import { useTranslation } from 'react-i18next'
import Breadcrumbs from './Breadcrumbs'

function PageHeader({ title, breadcrumbs, subtitle, actions, className = '' }) {
  const { t } = useTranslation()
  const trail = breadcrumbs ?? [{ label: t('header.home'), to: '/' }, { label: title }]

  return (
    <div className={`pt-6 pb-6 sm:pt-[33px] sm:pb-8 ${className}`}>
      <Breadcrumbs items={trail} />
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4 sm:mt-[18px]">
        <div className="min-w-0">
          <h1 className="text-h1 break-words">{title}</h1>
          {subtitle && <p className="mt-1 text-body-m text-secondary">{subtitle}</p>}
        </div>
        {actions}
      </div>
    </div>
  )
}

export default PageHeader
