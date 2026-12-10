import { Fragment, useEffect, useId, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import api from '../api'
import RecommendationsSection from '../components/RecommendationsSection'
import Button from '../components/ui/Button'
import GlassSurface from '../components/ui/GlassSurface'
import { CategoryIcon, IconCart, IconPackage, IconSnowflake } from '../components/ui/icons'

// Category circles around the cart in the hero picture (decorative)
const HERO_ORBIT = [
  { slug: 'clothing', position: 'left-[10%] top-[12%]' },
  { slug: 'electronics', position: 'right-[9%] top-[18%]' },
  { slug: 'home', position: 'bottom-[10%] left-[16%]' },
  { slug: 'beauty-health', position: 'bottom-[14%] right-[14%]' },
]

// Promo cards: title and button text keys; both lead to the catalog
const PROMOS = [
  { key: 'crave', titleKey: 'home.promo.craveTitle', ctaKey: 'home.promo.craveCta', Icon: IconCart },
  { key: 'pick', titleKey: 'home.promo.pickTitle', ctaKey: 'home.promo.pickCta', Icon: IconPackage },
]

// Countdown units: `part` of newYearCountdown(), `key` is the translation key of the label
const TIMER_UNITS = [
  { part: 'days', key: 'home.days' },
  { part: 'hours', key: 'home.hours' },
  { part: 'minutes', key: 'home.minutes' },
  { part: 'seconds', key: 'home.seconds' },
]

// Time left until the next New Year (January 1, 00:00 local time of the next year).
// Seconds are rounded up, so at 12:00:00 it shows exactly 12 hours to midnight.
function newYearCountdown(now) {
  const current = new Date(now)
  const target = new Date(current.getFullYear() + 1, 0, 1)
  const totalSeconds = Math.max(0, Math.ceil((target - current) / 1000))
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor(totalSeconds / 3600) % 24,
    minutes: Math.floor(totalSeconds / 60) % 60,
    seconds: totalSeconds % 60,
  }
}

// At least two digits with plain ASCII numbers ("05", "123"), whatever the UI language
function twoDigits(value) {
  return String(value).padStart(2, '0')
}

// Current time, updated right after every full second; the timer stops on unmount.
// Browsers slow timers down in hidden tabs by themselves, so nothing else is needed.
function useSecondTick() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    let timeoutId
    function schedule() {
      // Aligned to the next full second (+20 ms), so no second is skipped
      timeoutId = setTimeout(tick, 1000 - (Date.now() % 1000) + 20)
    }
    function tick() {
      setNow(Date.now())
      schedule()
    }
    schedule()
    return () => clearTimeout(timeoutId)
  }, [])
  return now
}

// Live countdown; a separate component, so only it re-renders every second
function NewYearCountdown() {
  const { t } = useTranslation()
  const countdown = newYearCountdown(useSecondTick())
  // role="timer" is not announced on every change (implicit aria-live="off")
  return (
    <div role="timer" aria-label={t('home.countdownLabel')} className="flex items-start justify-center gap-2 sm:gap-3">
      {TIMER_UNITS.map((item, index) => (
        <Fragment key={item.key}>
          {index > 0 && (
            <span className="mt-3 font-heading text-h3 text-secondary sm:mt-4" aria-hidden="true">
              :
            </span>
          )}
          <div className="flex flex-col items-center">
            {/* tabular-nums: digits of equal width, so the numbers do not shift */}
            <span className="countdown-box glass">{twoDigits(countdown[item.part])}</span>
            <span className="mt-2 text-micro text-secondary">{t(item.key)}</span>
          </div>
        </Fragment>
      ))}
    </div>
  )
}

function HomePage() {
  const { t, i18n } = useTranslation()
  const language = i18n.language
  const newYearTitleId = useId()
  const categoriesTitleId = useId()
  const promoTitleId = useId()
  const winterTitleId = useId()
  // Featured categories from GET /api/categories; empty if the request fails
  const [categories, setCategories] = useState([])

  // Loaded again after a language switch (names are localized); the old names stay meanwhile
  useEffect(() => {
    const controller = new AbortController()
    let cancelled = false
    api
      .get('/api/categories', { signal: controller.signal })
      .then((response) => {
        if (!cancelled) setCategories(response.data)
      })
      .catch(() => {
        // Leave the section without items; the rest of the page still works
      })
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [language])

  return (
    <main className="page-column pt-8 pb-16 sm:pt-[33px] flex flex-col gap-16">
      {/* Hero: Display/Hero with the accent word; the picture is a decorative glass tile */}
      {/* Two columns from 1024px: the long Polish and Ukrainian words need the width */}
      <section className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col items-start gap-8">
          <h1 className="text-hero break-words">
            <Trans i18nKey="home.heroTitle" components={{ accent: <span className="text-accent" /> }} />
          </h1>
          {/* Real link to the catalog: /shop is public, so guests go there too */}
          <Button as={Link} to="/shop">
            {t('home.startNow')}
          </Button>
        </div>
        <GlassSurface radius="2xl" className="art-tile h-64 sm:h-80" aria-hidden="true">
          <IconCart size={120} strokeWidth="1" />
          {HERO_ORBIT.map(({ slug, position }) => (
            <span key={slug} className={`category-circle glass glass-overlay absolute h-16 w-16 [&>svg]:h-7 [&>svg]:w-7 ${position}`}>
              <CategoryIcon slug={slug} />
            </span>
          ))}
        </GlassSurface>
      </section>

      {/* Popular Categories: real categories from the API; each opens the filtered catalog */}
      <section className="flex flex-col gap-8">
        <h2 id={categoriesTitleId} className="text-h2 text-center">
          {t('home.featuredCategories')}
        </h2>
        {/* Phones: one row that scrolls sideways, reaching the screen edges. From sm up a
            centered wrapping row (10 categories = two rows of 5). Focusable, so the row can
            be scrolled with the keyboard too. */}
        <div
          role="region"
          aria-labelledby={categoriesTitleId}
          tabIndex={0}
          className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 scroll-px-4 focus-visible:outline-2 focus-visible:outline-focus sm:mx-0 sm:flex-wrap sm:justify-center sm:gap-x-10 sm:gap-y-8 sm:overflow-visible sm:px-0 sm:pb-0"
        >
          {categories.map((category) => (
            <Link
              key={category.slug}
              to={`/shop?category=${encodeURIComponent(category.slug)}`}
              className="category-link flex w-28 shrink-0 snap-start flex-col items-center gap-3 sm:w-32"
            >
              <span className="category-circle glass" aria-hidden="true">
                <CategoryIcon slug={category.slug} />
              </span>
              <span className="text-center text-label-m font-semibold break-words">{category.name}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Promo cards */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2" aria-label={t('home.promo.label')}>
        {PROMOS.map((promo) => (
          <GlassSurface key={promo.key} as="article" radius="2xl" className="flex flex-col items-center gap-5 overflow-hidden p-6 text-center sm:p-8">
            <div className="art-tile -mx-8 -mt-8 h-44 w-[calc(100%+4rem)]" aria-hidden="true">
              <promo.Icon size={88} strokeWidth="1.1" />
            </div>
            <h2 id={`${promoTitleId}-${promo.key}`} className="text-h2 whitespace-pre-line">
              {t(promo.titleKey)}
            </h2>
            <Button as={Link} to="/shop" size="s" aria-describedby={`${promoTitleId}-${promo.key}`}>
              {t(promo.ctaKey)}
            </Button>
          </GlassSurface>
        ))}
      </section>

      {/* New year pack (countdown) and Winter drop (the theme from Extras) */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-[3fr_2fr]">
        <GlassSurface as="article" radius="2xl" className="flex flex-col items-center gap-6 p-6 text-center sm:p-10">
          <div className="flex flex-col gap-2">
            <h2 id={newYearTitleId} className="text-h2">
              {t('home.newYearPack')}
            </h2>
            <p className="text-body-m text-secondary">{t('home.newYearText')}</p>
          </div>

          <NewYearCountdown />

          {/* /extras is protected: guests are sent to the login page by ProtectedRoute.
              The block title is read with the link, so "Buy Now" has its context. */}
          <Button as={Link} to="/extras" size="s" aria-describedby={newYearTitleId}>
            {t('home.buyNow')}
          </Button>
        </GlassSurface>

        <GlassSurface as="article" radius="2xl" className="flex flex-col items-center gap-4 overflow-hidden p-6 text-center sm:p-8">
          <div className="art-tile -mx-8 -mt-8 h-40 w-[calc(100%+4rem)]" aria-hidden="true">
            <IconSnowflake size={84} strokeWidth="1.1" />
          </div>
          <h2 id={winterTitleId} className="text-h2">
            <Trans i18nKey="home.winterDrop.title" components={{ accent: <span className="text-accent" /> }} />
          </h2>
          <p className="max-w-xs text-body-s text-secondary">{t('home.winterDrop.text')}</p>
          <Button as={Link} to="/extras" variant="secondary" size="s" aria-describedby={winterTitleId}>
            {t('home.winterDrop.cta')}
          </Button>
        </GlassSurface>
      </section>

      {/* Recommendations: popular or personalized products (not in the design, styled like
          "You may also like" on the product page) */}
      <RecommendationsSection />
    </main>
  )
}

export default HomePage
