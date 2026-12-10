// Admin panel shell (screenshots 34, 40): the page header (Home › Admin panel › section and the
// H1, with an action slot on the right) above a glass side menu and the section content.
// On phones the menu becomes a row of pills above the content.
// A section puts its header button (e.g. "Add product") into the slot with <AdminHeaderActions>.
import { Suspense, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { AdminActionsSlot } from './AdminHeaderActions'
import PageHeader from './PageHeader'
import RouteFallback from './RouteFallback'

const ADMIN_LINKS = [
  { to: '/admin', key: 'admin.nav.products', titleKey: 'admin.products.title', end: true },
  { to: '/admin/logs', key: 'admin.nav.logs', titleKey: 'admin.logs.title' },
  { to: '/admin/analytics', key: 'admin.nav.analytics', titleKey: 'admin.analytics.title' },
]

function AdminLayout() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  // The element the sections render their header actions into
  const [actionsElement, setActionsElement] = useState(null)
  const current = ADMIN_LINKS.find((link) => (link.end ? pathname === link.to : pathname.startsWith(link.to))) ?? ADMIN_LINKS[0]

  return (
    <main className="page-column pb-16">
      <PageHeader
        title={t(current.titleKey)}
        breadcrumbs={[
          { label: t('header.home'), to: '/' },
          { label: t('admin.nav.panel'), to: '/admin' },
          { label: t(current.titleKey) },
        ]}
        actions={<div ref={setActionsElement} className="empty:hidden" />}
      />

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <nav aria-label={t('admin.nav.panel')} className="glass rounded-3xl p-3 lg:sticky lg:top-4 lg:w-56 lg:shrink-0">
          <p className="menu-caption hidden lg:block">{t('admin.nav.panel')}</p>
          <ul className="flex flex-wrap gap-1 lg:flex-col">
            {ADMIN_LINKS.map((link) => (
              <li key={link.to}>
                <NavLink to={link.to} end={link.end} className="menu-item">
                  {t(link.key)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 flex-1">
          <AdminActionsSlot value={actionsElement}>
            {/* A section's code loads on its first visit; the layout stays meanwhile */}
            <Suspense fallback={<RouteFallback inline />}>
              <Outlet />
            </Suspense>
          </AdminActionsSlot>
        </div>
      </div>
    </main>
  )
}

export default AdminLayout
