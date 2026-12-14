// Site header (DESIGN.md, section 7; screenshots 01, 03, 11, 27): a glass bar 1232px wide,
// 11px from the top, 56px high. Logo on the left, navigation in the middle with the
// active pill, glass icon buttons on the right: language · favorites · compare · cart · profile.
//
// Highlighting: the pill marks Home / Shop (also product pages) / About us / Extras; the cart
// icon marks cart, checkout and order placed; the heart favorites; the scales comparison;
// the profile icon the account pages and the admin panel. aria-current is "page" on the page
// itself and "true" on a page inside the section.
//
// Below 1024px the navigation moves into the phone menu (burger); below 640px the language,
// the DP balance and the comparison move there as well, so the bar fits a 320px screen.
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useCompare } from '../context/CompareContext'
import { useFavorites } from '../context/FavoritesContext'
import { formatDp } from '../utils/format'
import BrandLogo from './BrandLogo'
import LanguageMenu from './header/LanguageMenu'
import ProfileMenu from './header/ProfileMenu'
import LanguageSwitcher from './LanguageSwitcher'
import { Badge } from './ui/Badge'
import IconButton from './ui/IconButton'
import { IconCart, IconClose, IconCompare, IconHeart, IconMenu } from './ui/icons'

// Main navigation; `key` is the translation key of the label
const NAV_LINKS = [
  { href: '/', key: 'header.home' },
  { href: '/shop', key: 'header.shop', section: ['/product'] },
  { href: '/about', key: 'header.about' },
  // Only for signed-in users: the page needs an account
  { href: '/extras', key: 'header.extras', signedIn: true },
]

// Pages that light up an icon instead of a navigation pill
const ICON_SECTIONS = {
  favorites: ['/favorites'],
  compare: ['/compare'],
  cart: ['/cart', '/checkout', '/order-success'],
  profile: ['/orders', '/dashboard', '/tracking', '/profile', '/admin'],
}

function inSection(pathname, prefixes) {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
}

// aria-current for a link to `href` that also stands for the `section` pages
function currentFor(pathname, href, section = []) {
  if (pathname === href) return 'page'
  return inSection(pathname, section) ? 'true' : undefined
}

function iconCurrent(pathname, name) {
  const paths = ICON_SECTIONS[name]
  if (paths[0] === pathname) return 'page'
  return inSection(pathname, paths) ? 'true' : undefined
}

// The balance leads to the DP pack in Extras (PACK_ANCHOR in pages/ExtrasPage.jsx)
const TOP_UP_HREF = '/extras#dp-pack'

// Counter over an icon; the number for screen readers is in the link label
function Counter({ count }) {
  if (count <= 0) return null
  return (
    <Badge variant="accent" count aria-hidden="true">
      {count > 99 ? '99+' : count}
    </Badge>
  )
}

function BalancePill({ balance, className = '' }) {
  const { t } = useTranslation()
  const amount = formatDp(balance)
  return (
    <Link
      to={TOP_UP_HREF}
      aria-label={t('header.balanceTopUp', { balance: amount })}
      title={t('header.topUp')}
      className={`balance-pill ${className}`}
    >
      {amount}
    </Link>
  )
}

function Header() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const barRef = useRef(null)
  const burgerRef = useRef(null)
  const { totalItems } = useCart()
  const { count: favoritesCount } = useFavorites()
  const { count: compareCount } = useCompare()
  const { user, isLoading } = useAuth()
  const visibleLinks = NAV_LINKS.filter((link) => !link.signedIn || (!isLoading && user))
  const showBalance = !isLoading && user

  // The phone menu closes on a click outside the bar and on Escape (focus back to the burger)
  useEffect(() => {
    if (!isMenuOpen) return
    function handlePointerDown(event) {
      if (!barRef.current?.contains(event.target)) setIsMenuOpen(false)
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsMenuOpen(false)
        burgerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isMenuOpen])

  const closeMenu = () => setIsMenuOpen(false)

  return (
    <header className="header-column pt-[11px]">
      <div ref={barRef} className="glass site-header-bar relative">
        <Link to="/" className="site-logo shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus">
          <BrandLogo className="h-[26px] min-[360px]:h-7 sm:h-8" />
        </Link>

        {/* Centered in the bar on wide screens; between the logo and the icons on laptops */}
        <nav
          aria-label={t('header.main')}
          className="hidden lg:flex flex-1 justify-center xl:absolute xl:left-1/2 xl:-translate-x-1/2"
        >
          <ul className="flex items-center gap-1">
            {visibleLinks.map((link) => (
              <li key={link.href}>
                <Link to={link.href} aria-current={currentFor(pathname, link.href, link.section)} className="nav-link">
                  {t(link.key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1 min-[360px]:gap-1.5 sm:gap-3">
          {showBalance && <BalancePill balance={user.virtual_balance} className="hidden sm:inline-flex" />}
          <LanguageMenu className="hidden sm:block" />
          <IconButton
            as={Link}
            to="/favorites"
            label={t('header.favorites', { count: favoritesCount })}
            icon={<IconHeart />}
            current={iconCurrent(pathname, 'favorites')}
          >
            <Counter count={favoritesCount} />
          </IconButton>
          <IconButton
            as={Link}
            to="/compare"
            label={t('header.compare', { count: compareCount })}
            icon={<IconCompare />}
            current={iconCurrent(pathname, 'compare')}
            className="hidden sm:inline-grid"
          >
            <Counter count={compareCount} />
          </IconButton>
          <IconButton
            as={Link}
            to="/cart"
            label={t('header.cart', { count: totalItems })}
            icon={<IconCart />}
            current={iconCurrent(pathname, 'cart')}
          >
            <Counter count={totalItems} />
          </IconButton>
          <ProfileMenu pathname={pathname} current={iconCurrent(pathname, 'profile')} />
          <IconButton
            ref={burgerRef}
            label={isMenuOpen ? t('header.closeMenu') : t('header.openMenu')}
            icon={isMenuOpen ? <IconClose /> : <IconMenu />}
            aria-expanded={isMenuOpen}
            aria-controls={isMenuOpen ? 'phone-menu' : undefined}
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="lg:hidden"
          />
        </div>

        {/* Phone menu: same glass menu style, full width of the bar */}
        {isMenuOpen && (
          <div id="phone-menu" className="menu glass glass-overlay left-0 right-0 max-h-none lg:hidden">
            <div className="max-h-[calc(100dvh-8rem)] overflow-y-auto overscroll-contain">
              <nav aria-label={t('header.main')}>
                <ul className="flex flex-col">
                  {visibleLinks.map((link) => (
                    <li key={link.href}>
                      <Link
                        to={link.href}
                        aria-current={currentFor(pathname, link.href, link.section)}
                        onClick={closeMenu}
                        className="menu-item"
                      >
                        {t(link.key)}
                      </Link>
                    </li>
                  ))}
                  {/* The scales icon does not fit the bar on phones */}
                  <li className="sm:hidden">
                    <Link
                      to="/compare"
                      aria-current={iconCurrent(pathname, 'compare')}
                      onClick={closeMenu}
                      className="menu-item"
                    >
                      <IconCompare />
                      {t('header.compare', { count: compareCount })}
                    </Link>
                  </li>
                </ul>
              </nav>
              <div className="sm:hidden">
                <div className="menu-divider" />
                {showBalance && (
                  <Link
                    to={TOP_UP_HREF}
                    onClick={closeMenu}
                    aria-label={t('header.balanceTopUp', { balance: formatDp(user.virtual_balance) })}
                    className="menu-item justify-between"
                  >
                    <span className="text-secondary">{t('common.yourBalance')}</span>
                    <span className="font-bold tabular-nums">{formatDp(user.virtual_balance)}</span>
                  </Link>
                )}
                <div className="menu-row">
                  <span aria-hidden="true">{t('header.language')}</span>
                  <LanguageSwitcher />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  )
}

export default Header
