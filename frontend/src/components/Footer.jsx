// Site footer (DESIGN.md, section 7; screenshots 01, 03, 20): a glass bar with the logo and
// a tagline, e-mail, phone, social account and copyright. Shown only on Home, Shop (catalog
// and product page) and About us (see App.jsx).
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import BrandLogo from './BrandLogo'

// Contact details from the design. They are placeholders until the real ones are known:
// change them here only.
const CONTACTS = {
  email: 'hello@dofme.shop',
  phone: '+48 22 555 01 23',
  social: '@dofme.shop',
}

const linkClass =
  'rounded-sm hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus'

function Footer() {
  const { t } = useTranslation()
  const year = new Date().getFullYear()

  return (
    // Below 1352px the fixed chat button would cover the end of the bar: room is left under it
    <footer className="page-column mt-auto pb-[92px] min-[1352px]:pb-6">
      <div className="glass flex flex-col gap-5 rounded-3xl px-6 py-6 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
        <div className="flex flex-col gap-2">
          <Link
            to="/"
            className="site-logo self-start focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus"
          >
            <BrandLogo className="h-8" />
          </Link>
          <p className="text-caption text-secondary">{t('footer.tagline')}</p>
        </div>

        <ul
          aria-label={t('footer.contacts')}
          className="flex flex-col gap-2 text-body-s text-secondary sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6"
        >
          <li>
            <a href={`mailto:${CONTACTS.email}`} className={linkClass}>
              {CONTACTS.email}
            </a>
          </li>
          <li>
            <a href={`tel:${CONTACTS.phone.replace(/\s/g, '')}`} className={linkClass}>
              {CONTACTS.phone}
            </a>
          </li>
          <li>{CONTACTS.social}</li>
        </ul>

        <p className="text-caption text-secondary">{t('footer.copyright', { year })}</p>
      </div>
    </footer>
  )
}

export default Footer
