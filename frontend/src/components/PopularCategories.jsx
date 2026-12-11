// "Popular categories" on the home page: a selection of 6 categories with active products and
// an "All categories" circle that opens the catalog.
//
// - Signed-in user with a history: their categories first (utils/categorySelection.js), from
//   the recommendations answer (shared with the products block, no extra request), the cart
//   lines and the categories of their favorites / compared products.
// - Guest or no history: a shuffled order, fixed for the browser session.
// - While the first data loads: skeleton circles. If the personal data does not come in time
//   (error or slow answer), the shuffled selection is shown at once and stays for this visit
//   of the page, so the circles do not jump.
import { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import api from '../api'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useCompare } from '../context/CompareContext'
import { useFavorites } from '../context/FavoritesContext'
import useProductCategories from '../hooks/useProductCategories'
import { SHOWN_CATEGORIES, categoryWeights, selectCategories, sessionSeed } from '../utils/categorySelection'
import CategoryVisual from './CategoryVisual'
import Skeleton from './ui/Skeleton'
import { IconGrid } from './ui/icons'

// How long the personal data may take before the shuffled selection is shown
const PERSONAL_WAIT_MS = 1500
// Newest favorites whose category is looked up
const FAVORITES_LOOKED_UP = 6

// Phones: one row that scrolls sideways, reaching the screen edges. From 640px a centered
// row that may wrap; one row from 1024px (7 circles, narrower ones up to 1280px)
const ROW =
  '-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 scroll-px-4 focus-visible:outline-2 focus-visible:outline-focus sm:mx-0 sm:flex-wrap sm:justify-center sm:gap-x-10 sm:gap-y-8 sm:overflow-visible sm:px-0 sm:pb-0 lg:flex-nowrap lg:gap-x-6 xl:gap-x-10'
const ITEM = 'category-link flex w-28 shrink-0 snap-start flex-col items-center gap-3 sm:w-32 lg:w-28 xl:w-32'

// recommendations: the result of useRecommendations()
function PopularCategories({ recommendations }) {
  const { t, i18n } = useTranslation()
  const language = i18n.language
  const titleId = useId()
  const { user, isLoading: isAuthLoading } = useAuth()
  const { ids: favoriteIds } = useFavorites()
  const { ids: compareIds } = useCompare()
  const { items: cartItems } = useCart()
  const [seed] = useState(sessionSeed)

  // GET /api/categories, again after a language switch (names are localized); the old names
  // stay on screen meanwhile
  const [categories, setCategories] = useState({ data: null, failed: false })
  useEffect(() => {
    const controller = new AbortController()
    let cancelled = false
    api
      .get('/api/categories', { signal: controller.signal })
      .then((response) => {
        if (!cancelled) setCategories({ data: response.data, failed: false })
      })
      .catch(() => {
        if (!cancelled) setCategories((current) => ({ ...current, failed: current.data === null }))
      })
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [language])

  // Categories of the favorites and the compared products (only a signed-in user has lists)
  const lookedUp = user ? [...favoriteIds.slice(0, FAVORITES_LOOKED_UP), ...compareIds] : []
  const productCategories = useProductCategories(lookedUp)

  const personalReady =
    !isAuthLoading && (!user || (recommendations.answered && productCategories.loaded))
  // Set when the personal data was late: the shuffled selection stays for this page visit
  const [tooLate, setTooLate] = useState(false)
  useEffect(() => {
    if (personalReady || tooLate) return undefined
    const timer = setTimeout(() => setTooLate(true), PERSONAL_WAIT_MS)
    return () => clearTimeout(timer)
  }, [personalReady, tooLate])

  // Once the circles are on screen they stay (no skeleton again when the lists change)
  const [shownOnce, setShownOnce] = useState(false)
  const loading = categories.data === null || (!shownOnce && !personalReady && !tooLate)
  if (!loading && !shownOnce) setShownOnce(true)

  if (categories.failed) return null

  let shown = []
  let personalized = false
  if (!loading) {
    const available = categories.data.filter((category) => category.products_count > 0)
    const history =
      user && !tooLate
        ? categoryWeights(recommendations.data, {
            favorites: favoriteIds.slice(0, FAVORITES_LOOKED_UP).map(productCategories.categoryOf),
            compared: compareIds.map(productCategories.categoryOf),
            cart: cartItems.map((item) => item.category_slug),
          })
        : null
    const selection = selectCategories(
      available.map((category) => category.slug),
      seed,
      history
    )
    const bySlug = new Map(available.map((category) => [category.slug, category]))
    shown = selection.slugs.map((slug) => bySlug.get(slug))
    personalized = selection.personalized
  }

  return (
    <section className="flex flex-col gap-8" aria-labelledby={titleId} aria-busy={loading}>
      <div className="flex flex-col items-center gap-2 text-center">
        <h2 id={titleId} className="text-h2">
          {t('home.featuredCategories')}
        </h2>
        {personalized && <p className="text-caption text-secondary">{t('home.categoriesForYou')}</p>}
      </div>

      {loading ? (
        <div className={ROW} aria-hidden="true">
          {Array.from({ length: SHOWN_CATEGORIES + 1 }, (_, index) => (
            <div key={index} className={ITEM}>
              <Skeleton className="h-24 w-24 rounded-full" />
              <Skeleton className="h-4 w-20 rounded-md" />
            </div>
          ))}
        </div>
      ) : (
        // Focusable, so the phone row can be scrolled with the keyboard too
        <div role="region" aria-labelledby={titleId} tabIndex={0} className={ROW}>
          {shown.map((category) => (
            <Link key={category.slug} to={`/shop?category=${encodeURIComponent(category.slug)}`} className={ITEM}>
              {/* Hidden from screen readers: the name below already labels the link */}
              <span className="category-circle glass" aria-hidden="true">
                <CategoryVisual slug={category.slug} name={category.name} />
              </span>
              <span className="text-center text-label-m font-semibold break-words">{category.name}</span>
            </Link>
          ))}
          <Link to="/shop" className={ITEM}>
            <span className="category-circle glass" aria-hidden="true">
              <IconGrid />
            </span>
            <span className="text-center text-label-m font-semibold break-words">{t('home.allCategories')}</span>
          </Link>
        </div>
      )}
      {loading && <span className="sr-only" role="status">{t('common.loading')}</span>}
    </section>
  )
}

export default PopularCategories
