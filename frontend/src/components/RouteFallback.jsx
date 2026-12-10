// Placeholder while the code of a page loads (routes split into their own chunks, App.jsx):
// the page frame with a skeleton title and content blocks, so the header and the layout do
// not jump. Shown only on the first open of such a page; moving between pages keeps the old
// page on screen until the new code is ready (the router updates in a transition).
// `inline`: inside a layout that already has its title (the admin panel sections).
import { useTranslation } from 'react-i18next'
import Skeleton from './ui/Skeleton'

function RouteFallback({ inline = false }) {
  const { t } = useTranslation()
  const blocks = (
    <div className="flex flex-col gap-6" aria-hidden="true">
      <Skeleton className="h-11 w-full max-w-md rounded-full" />
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-28 rounded-3xl" />
        <Skeleton className="h-28 rounded-3xl" />
        <Skeleton className="h-28 rounded-3xl" />
      </div>
      <Skeleton className="h-72 rounded-3xl" />
    </div>
  )

  if (inline) {
    return (
      <div role="status">
        <span className="sr-only">{t('common.loading')}</span>
        {blocks}
      </div>
    )
  }

  return (
    <main className="page-column pb-16" role="status">
      <span className="sr-only">{t('common.loading')}</span>
      {/* Breadcrumbs and H1 of the page header (PageHeader: y 100 / 136, content from 212) */}
      <div className="flex flex-col gap-4 pt-[33px] pb-10" aria-hidden="true">
        <Skeleton className="h-4 w-40 rounded-md" />
        <Skeleton className="h-10 w-72 max-w-full rounded-lg" />
      </div>
      {blocks}
    </main>
  )
}

export default RouteFallback
