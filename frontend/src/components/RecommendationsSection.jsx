// Home page block with products from GET /api/recommendations.
// The backend learns about favorites, comparison and cart only from the ids sent here,
// because those lists live in the browser. The block hides itself on an error or empty list.
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import api from '../api'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useCompare } from '../context/CompareContext'
import { useFavorites } from '../context/FavoritesContext'
import { makeRequestKey } from '../utils/requestKey'
import LoadingSkeleton from './LoadingSkeleton'
import ProductCard from './ProductCard'
import Skeleton from './ui/Skeleton'

const LIMIT = 8
// The backend accepts at most 20 ids per list
const MAX_IDS = 20
// Wait for a pause in list changes (e.g. several hearts clicked) before asking again
const LIST_CHANGE_DELAY_MS = 600
// 2 columns on phones, 4 on wide screens; the same grid for the skeleton
const GRID = 'grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6'

// Literal keys, so check:i18n can find them
const REASON_KEYS = {
  popular: 'home.recommendations.reasons.popular',
  new: 'home.recommendations.reasons.new',
  category_purchased: 'home.recommendations.reasons.categoryPurchased',
  category_favorite: 'home.recommendations.reasons.categoryFavorite',
  category_compared: 'home.recommendations.reasons.categoryCompared',
  category_cart: 'home.recommendations.reasons.categoryCart',
}

// Query params as a JSON string (a stable key). Favorites are newest first;
// comparison and cart keep the order added, so their newest ids are at the end.
// Ids are sorted, so the same set of products always gives the same key.
// Empty lists are not sent.
function buildParamsKey(favoriteIds, compareIds, cartIds) {
  const lists = {
    favorite_ids: favoriteIds.slice(0, MAX_IDS),
    compare_ids: compareIds.slice(-MAX_IDS),
    cart_ids: cartIds.slice(-MAX_IDS),
  }
  const params = { limit: LIMIT }
  for (const [name, ids] of Object.entries(lists)) {
    if (ids.length > 0) params[name] = [...ids].sort().join(',')
  }
  return JSON.stringify(params)
}

function RecommendationsSection() {
  const { t, i18n } = useTranslation()
  const language = i18n.language
  const { user, isLoading: isAuthLoading } = useAuth()
  const { ids: favoriteIds } = useFavorites()
  const { ids: compareIds } = useCompare()
  const { items: cartItems } = useCart()

  const owner = user?.id ?? null
  const paramsKey = buildParamsKey(
    favoriteIds,
    compareIds,
    cartItems.map((item) => item.id)
  )

  // Params actually used for the request: list changes arrive here after the delay
  const [settled, setSettled] = useState({ owner, paramsKey })
  // Another account (login, logout): use its lists at once, without the delay
  if (settled.owner !== owner) {
    setSettled({ owner, paramsKey })
  }

  useEffect(() => {
    if (settled.paramsKey === paramsKey) return
    const timer = setTimeout(
      () => setSettled((prev) => ({ ...prev, paramsKey })),
      LIST_CHANGE_DELAY_MS
    )
    return () => clearTimeout(timer)
  }, [paramsKey, settled.paramsKey])

  // The language is part of the key: titles and categories come localized
  const requestKey = makeRequestKey([settled.owner, settled.paramsKey], language)

  // data: the last successful answer (kept on screen while a new one loads)
  const [result, setResult] = useState({ key: null, data: null, failed: false })
  // Key of the answer in `result`, readable inside the effect without re-running it
  const resultKeyRef = useRef(null)

  useEffect(() => {
    // Wait until the session is known: the lists and the token depend on it
    if (isAuthLoading) return
    // This exact request is already answered: do not send it again
    if (resultKeyRef.current === requestKey) return

    const controller = new AbortController()
    let cancelled = false
    const [, requestParamsKey] = JSON.parse(requestKey)

    api
      .get('/api/recommendations', {
        params: JSON.parse(requestParamsKey),
        signal: controller.signal,
      })
      .then((response) => {
        if (cancelled) return
        resultKeyRef.current = requestKey
        setResult({ key: requestKey, data: response.data, failed: false })
      })
      .catch(() => {
        if (cancelled) return
        // Hide the block quietly; the rest of the page keeps working
        resultKeyRef.current = requestKey
        setResult({ key: requestKey, data: null, failed: true })
      })

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [requestKey, isAuthLoading])

  const { data } = result

  // First load: skeleton in the same grid; after an error: nothing
  if (!data) {
    if (result.failed) return null
    return (
      <section className="flex flex-col gap-8" aria-busy="true">
        <Skeleton className="mx-auto h-9 w-64 max-w-full rounded-lg" />
        <LoadingSkeleton variant="cards" count={LIMIT} gridClassName={GRID} />
      </section>
    )
  }

  if (data.items.length === 0) return null

  const title =
    data.strategy === 'personalized'
      ? t('home.recommendations.personalizedTitle')
      : t('home.recommendations.popularTitle')

  return (
    <section className="flex flex-col gap-8" aria-labelledby="recommendations-title">
      <h2 id="recommendations-title" className="text-h2 text-center">
        {title}
      </h2>
      <div className={`grid ${GRID}`}>
        {data.items.map(({ reason, reason_category: category, ...product }) => {
          const reasonKey = REASON_KEYS[reason]
          return (
            // min-w-0 + wrap-anywhere: long titles wrap instead of widening the page;
            // grid makes the card fill the cell, so the buttons line up at the bottom
            <div key={product.id} className="grid min-w-0 wrap-anywhere">
              <ProductCard
                product={product}
                headingLevel="h3"
                note={reasonKey ? t(reasonKey, { category: category ?? '' }) : null}
              />
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default RecommendationsSection
