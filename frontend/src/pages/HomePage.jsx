import { Fragment, useEffect, useId, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import api from '../api'
import PopularCategories from '../components/PopularCategories'
import RecommendationsSection from '../components/RecommendationsSection'
import Button from '../components/ui/Button'
import GlassSurface from '../components/ui/GlassSurface'
import { useAuth } from '../context/AuthContext'
import useRecommendations from '../hooks/useRecommendations'
import useTheme from '../hooks/useTheme'
import { formatEur } from '../utils/format'
import { DARK_MODE, WINTER_THEME } from '../utils/theme'

// Photos of the designer (docs/ASSETS.md); width / height are the real file sizes.
// A slot with `light` and `dark` variants renders only the one of the theme on screen (Winter
// uses the light one), so the other file is never requested. `fit` and `blend` are classes of
// the home photos in styles/ui.css.
const HERO_IMAGE = {
  light: { src: '/images/home/hero-cart-light.webp', width: 603, height: 571, fit: 'is-cutout' },
  dark: { src: '/images/home/hero-cart-dark.webp', width: 1100, height: 619, fit: 'is-cover' },
}

const PASTA_IMAGE = { src: '/images/home/promo-crave-pasta.webp', width: 1000, height: 979 }

const WINTER_IMAGE = { src: '/images/home/winter-baubles.webp', width: 615, height: 1000 }

// Promo cards: title and button text keys and the photo; both lead to the catalog
const PROMOS = [
  {
    key: 'crave',
    titleKey: 'home.promo.craveTitle',
    ctaKey: 'home.promo.craveCta',
    image: { light: PASTA_IMAGE, dark: PASTA_IMAGE },
  },
  {
    key: 'pick',
    titleKey: 'home.promo.pickTitle',
    ctaKey: 'home.promo.pickCta',
    image: {
      light: { src: '/images/home/promo-pick-flowers-light.webp', width: 891, height: 900 },
      // The black background of this file is blended into the dark card
      dark: { src: '/images/home/promo-pick-flowers-dark.webp', width: 881, height: 900, blend: 'is-blend-dark' },
    },
  },
]

// The variant of a themed photo for the theme on screen
function themed(image, theme) {
  return theme === DARK_MODE ? image.dark : image.light
}

// Price of the winter theme in the Extras catalog (GET /api/extras), as the API sends it.
// The endpoint needs a login, so guests get null and the title is shown without a price.
// The last answer is kept for this page load, so the price does not blink on a later visit.
let cachedWinterPrice = null

function useWinterThemePrice() {
  const { user } = useAuth()
  const signedIn = Boolean(user)
  const [price, setPrice] = useState(cachedWinterPrice)
  useEffect(() => {
    if (!signedIn) return undefined
    const controller = new AbortController()
    api
      .get('/api/extras', { signal: controller.signal })
      .then(({ data }) => {
        const winter = data.themes.find((item) => item.id === WINTER_THEME)
        cachedWinterPrice = winter?.price_eur ?? null
        setPrice(cachedWinterPrice)
      })
      .catch(() => {
        // No price on an error: the card keeps the title without it
      })
    return () => controller.abort()
  }, [signedIn])
  return signedIn ? price : null
}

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
  const { t } = useTranslation()
  const newYearTitleId = useId()
  const promoTitleId = useId()
  const winterTitleId = useId()
  // One recommendations request for the categories selection and the products block
  const recommendations = useRecommendations()
  const { theme } = useTheme()
  const winterPrice = useWinterThemePrice()
  const hero = themed(HERO_IMAGE, theme)

  return (
    <main className="page-column pt-8 pb-16 sm:pt-[33px] flex flex-col gap-16">
      {/* Hero: Display/Hero with the accent word; the photo is decorative. It is the largest
          image of the first screen, so it is not lazy and has a high priority. */}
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
        <GlassSurface radius="2xl" className="home-photo hero-photo h-64 sm:h-80 lg:h-96" aria-hidden="true">
          <img
            src={hero.src}
            width={hero.width}
            height={hero.height}
            alt=""
            decoding="async"
            fetchPriority="high"
            className={hero.fit}
          />
        </GlassSurface>
      </section>

      {/* Popular Categories: 6 categories (personal ones first) and "All categories" */}
      <PopularCategories recommendations={recommendations} />

      {/* Promo cards */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2" aria-label={t('home.promo.label')}>
        {PROMOS.map((promo) => {
          const image = themed(promo.image, theme)
          return (
            <GlassSurface key={promo.key} as="article" radius="2xl" className="flex flex-col items-center gap-5 overflow-hidden p-6 text-center sm:p-8">
              {/* The plate hangs from the top edge of the card, which cuts off its upper part */}
              <div className="home-photo promo-photo -mx-6 -mt-6 sm:-mx-8 sm:-mt-8" aria-hidden="true">
                <img
                  src={image.src}
                  width={image.width}
                  height={image.height}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className={image.blend}
                />
              </div>
              <h2 id={`${promoTitleId}-${promo.key}`} className="text-h2 whitespace-pre-line">
                {t(promo.titleKey)}
              </h2>
              <Button as={Link} to="/shop" size="s" aria-describedby={`${promoTitleId}-${promo.key}`}>
                {t(promo.ctaKey)}
              </Button>
            </GlassSurface>
          )
        })}
      </section>

      {/* New year pack (countdown) and Winter drop (the theme from Extras) */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-[3fr_2fr]">
        <GlassSurface as="article" radius="2xl" className="flex flex-col items-center justify-center gap-6 p-6 text-center sm:p-10">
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
          {/* Baubles hang from the top edge of the card, the text is under them */}
          <div className="home-photo winter-photo -mx-6 -mt-6 sm:-mx-8 sm:-mt-8" aria-hidden="true">
            <img
              src={WINTER_IMAGE.src}
              width={WINTER_IMAGE.width}
              height={WINTER_IMAGE.height}
              alt=""
              loading="lazy"
              decoding="async"
            />
          </div>
          {/* The price comes from the Extras catalog, so it is known only to signed-in users */}
          <h2 id={winterTitleId} className="text-h2">
            {winterPrice === null ? (
              <Trans i18nKey="home.winterDrop.title" components={{ accent: <span className="text-accent" /> }} />
            ) : (
              <Trans
                i18nKey="home.winterDrop.titlePrice"
                values={{ price: formatEur(winterPrice) }}
                components={{ accent: <span className="whitespace-nowrap text-accent" /> }}
              />
            )}
          </h2>
          <p className="max-w-xs text-body-s text-secondary">{t('home.winterDrop.text')}</p>
          <Button as={Link} to="/extras" variant="secondary" size="s" aria-describedby={winterTitleId}>
            {t('home.winterDrop.cta')}
          </Button>
        </GlassSurface>
      </section>

      {/* Recommendations: popular or personalized products (not in the design, styled like
          "You may also like" on the product page) */}
      <RecommendationsSection recommendations={recommendations} />
    </main>
  )
}

export default HomePage
