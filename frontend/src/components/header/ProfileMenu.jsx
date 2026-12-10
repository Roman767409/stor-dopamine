// Profile menu of the header (screenshot 27): e-mail, account links (+ "Admin panel" for
// admins), the "Theme" row with the Light | Dark switch, and Log out. Guests get the same
// menu with the theme row and a Log in button, so the theme can be changed without an account.
// Disclosure pattern: the icon button toggles the panel right after it (Tab goes into it);
// Escape or a click outside closes it, Escape gives the focus back to the button.
import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import useTheme from '../../hooks/useTheme'
import ThemeSwitcher from '../ThemeSwitcher'
import Button from '../ui/Button'
import IconButton from '../ui/IconButton'
import { IconUser } from '../ui/icons'

const PROFILE_LINKS = [
  { href: '/orders', key: 'header.myOrders' },
  { href: '/dashboard', key: 'header.dashboard' },
  { href: '/tracking', key: 'header.tracking' },
  { href: '/profile', key: 'header.profile' },
]

// "page" on the page itself, "true" on a page inside its section (order details)
function linkCurrent(pathname, href) {
  if (pathname === href) return 'page'
  return pathname.startsWith(`${href}/`) ? 'true' : undefined
}

function ProfileMenu({ pathname, current }) {
  const { t } = useTranslation()
  const { user, isLoading, logout } = useAuth()
  const { winter } = useTheme()
  const [isOpen, setIsOpen] = useState(false)
  const rootRef = useRef(null)
  const triggerRef = useRef(null)
  const panelId = useId()

  useEffect(() => {
    if (!isOpen) return
    function handlePointerDown(event) {
      if (!rootRef.current?.contains(event.target)) setIsOpen(false)
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  // While the session is checked the icon just stays in place, without an action
  if (isLoading) {
    return <IconButton label={t('header.profileMenu')} icon={<IconUser />} disabled />
  }

  const close = () => setIsOpen(false)

  function handleLogout() {
    logout()
    close()
  }

  return (
    <div ref={rootRef} className="relative">
      <IconButton
        ref={triggerRef}
        label={t('header.profileMenu')}
        icon={<IconUser />}
        current={current}
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        onClick={() => setIsOpen(!isOpen)}
      />
      {isOpen && (
        <div id={panelId} className="menu glass glass-overlay right-0 w-64 max-h-none">
          <div className="max-h-[calc(100dvh-7rem)] overflow-y-auto overscroll-contain">
            {user && (
              <>
                <p className="menu-caption truncate" title={user.email}>
                  {user.email}
                </p>
                <div className="menu-divider" />
                <nav aria-label={t('header.account')}>
                  <ul className="flex flex-col">
                    {PROFILE_LINKS.map((link) => (
                      <li key={link.href}>
                        <Link
                          to={link.href}
                          aria-current={linkCurrent(pathname, link.href)}
                          onClick={close}
                          className="menu-item"
                        >
                          {t(link.key)}
                        </Link>
                      </li>
                    ))}
                    {user.role === 'admin' && (
                      <li>
                        <Link
                          to="/admin"
                          aria-current={linkCurrent(pathname, '/admin')}
                          onClick={close}
                          className="menu-item"
                        >
                          {t('header.adminPanel')}
                        </Link>
                      </li>
                    )}
                  </ul>
                </nav>
                <div className="menu-divider" />
              </>
            )}

            {/* Winter (Extras) replaces Light / Dark while it is on */}
            {!winter && (
              <>
                <div className="menu-row">
                  <span aria-hidden="true">{t('header.theme')}</span>
                  <ThemeSwitcher showLabels />
                </div>
                <div className="menu-divider" />
              </>
            )}

            <div className="px-1 py-1">
              {user ? (
                <Button variant="secondary" size="s" onClick={handleLogout}>
                  {t('common.logOut')}
                </Button>
              ) : (
                <Button as={Link} to="/login" size="s" className="w-full" onClick={close}>
                  {t('common.logIn')}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ProfileMenu
