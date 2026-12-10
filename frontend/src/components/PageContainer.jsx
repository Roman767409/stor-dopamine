// Page wrapper: the 1200px content column (DESIGN.md, section 7) with the page header
// (breadcrumbs + H1, see PageHeader) when the page has a title. The section gap (64px)
// stays under the content.
import PageHeader from './PageHeader'

function PageContainer({ title, breadcrumbs, subtitle, actions, children }) {
  return (
    <main className={`page-column pb-16 ${title ? '' : 'pt-8 sm:pt-[33px]'}`}>
      {title && <PageHeader title={title} breadcrumbs={breadcrumbs} subtitle={subtitle} actions={actions} />}
      {children}
    </main>
  )
}

export default PageContainer
