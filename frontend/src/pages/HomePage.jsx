import { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import api from '../api'
import RecommendationsSection from '../components/RecommendationsSection'
import { focusRing } from '../utils/styles'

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
    <div role="timer" aria-label={t('home.countdownLabel')} className="flex gap-4">
      {TIMER_UNITS.map((item) => (
        <div key={item.key} className="flex flex-col items-center">
          {/* tabular-nums: digits of equal width, so the numbers do not shift */}
          <span className="bg-gray-200 rounded-xl w-16 h-16 flex items-center justify-center text-2xl font-bold tabular-nums">
            {twoDigits(countdown[item.part])}
          </span>
          <span className="text-xs text-gray-600 mt-2">{t(item.key)}</span>
        </div>
      ))}
    </div>
  )
}

function HomePage() {
  const { t, i18n } = useTranslation()
  const language = i18n.language
  const newYearTitleId = useId()
  const categoriesTitleId = useId()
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
    <main className="max-w-[1100px] mx-auto px-6 py-10 flex flex-col gap-16">
      {/* Hero */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        <div className="flex flex-col gap-6">
          <h1 className="text-4xl md:text-5xl font-bold leading-tight">
            {t('home.heroTitle')}
          </h1>
          {/* Real link to the catalog: /shop is public, so guests go there too */}
          <Link
            to="/shop"
            className={`self-start bg-gray-200 hover:bg-gray-300 rounded-full px-8 py-3 font-medium ${focusRing}`}
          >
            {t('home.startNow')}
          </Link>
        </div>
        <div className="bg-gray-200 rounded-xl h-72" />
      </section>

      {/* Featured Categories */}
      <section className="flex flex-col gap-8">
        <h2 id={categoriesTitleId} className="text-2xl font-bold text-center">
          {t('home.featuredCategories')}
        </h2>
        {/* Phones: one row that scrolls sideways (10 categories would be five rows of
            big tiles), reaching the screen edges. From sm up: a centered wrapping row
            of 3, then 5 per line (10 categories = two full rows). Focusable, so the
            row can be scrolled with the keyboard too. */}
        <div
          role="region"
          aria-labelledby={categoriesTitleId}
          tabIndex={0}
          className={`-mx-6 px-6 pb-2 flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-px-6 sm:mx-0 sm:px-0 sm:pb-0 sm:flex-wrap sm:justify-center sm:gap-6 sm:overflow-visible ${focusRing}`}
        >
          {categories.map((category) => (
            <div
              key={category.slug}
              className="shrink-0 snap-start flex flex-col items-center gap-3 w-32 sm:w-[calc(100%/3-1rem)] md:w-[calc(20%-1.2rem)]"
            >
              <div className="bg-gray-200 rounded-xl aspect-square w-full" />
              <span className="text-sm font-medium text-center break-words">{category.name}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Banners */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-gray-200 rounded-xl h-48" />
        <div className="bg-gray-200 rounded-xl h-48" />
      </section>

      {/* New year pack */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        <div className="flex flex-col gap-5">
          <h2 id={newYearTitleId} className="text-3xl font-bold">
            {t('home.newYearPack')}
          </h2>
          <p className="text-gray-600">{t('home.newYearText')}</p>

          <NewYearCountdown />

          {/* /extras is protected: guests are sent to the login page by ProtectedRoute.
              The block title is read with the link, so "Buy Now" has its context. */}
          <Link
            to="/extras"
            aria-describedby={newYearTitleId}
            className={`self-start bg-gray-200 hover:bg-gray-300 rounded-full px-8 py-3 font-medium ${focusRing}`}
          >
            {t('home.buyNow')}
          </Link>
        </div>
        <div className="bg-gray-200 rounded-xl h-72" />
      </section>

      {/* Recommendations: popular or personalized products */}
      <RecommendationsSection />

      {/* Footer placeholder */}
      <footer className="bg-gray-200 rounded-xl h-40" />
    </main>
  )
}

export default HomePage
