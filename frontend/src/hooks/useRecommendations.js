// GET /api/recommendations for the home page, shared by the recommended products and the
// "Popular categories" selection (one request for both).
// The backend learns about favorites, comparison and cart only from the ids sent here,
// because those lists live in the browser.
//
// Returns { data, failed, answered }: data is the last successful answer (kept on screen while
// a new one loads), answered = the current request has its answer (or failed).
// Answers are kept for the page session, so going back to the home page shows them at once.
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import api from '../api'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useCompare } from '../context/CompareContext'
import { useFavorites } from '../context/FavoritesContext'
import { rememberProducts } from '../utils/productCache'
import { makeRequestKey } from '../utils/requestKey'

export const RECOMMENDATIONS_LIMIT = 8
// The backend accepts at most 20 ids per list
const MAX_IDS = 20
// Wait for a pause in list changes (e.g. several hearts clicked) before asking again
const LIST_CHANGE_DELAY_MS = 600

// requestKey -> answer, for this page session
const answers = new Map()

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
  const params = { limit: RECOMMENDATIONS_LIMIT }
  for (const [name, ids] of Object.entries(lists)) {
    if (ids.length > 0) params[name] = [...ids].sort().join(',')
  }
  return JSON.stringify(params)
}

export default function useRecommendations() {
  const { i18n } = useTranslation()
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

  // The last answer of this hook: { key, data, failed }
  const [result, setResult] = useState({ key: null, data: null, failed: false })
  // Key of the request in flight or answered, readable inside the effect without re-running it
  const sentKeyRef = useRef(null)

  useEffect(() => {
    // Wait until the session is known: the lists and the token depend on it
    if (isAuthLoading) return undefined
    // This exact request is already answered (now or on an earlier visit): no new request
    if (answers.has(requestKey) || sentKeyRef.current === requestKey) return undefined

    const controller = new AbortController()
    let cancelled = false
    sentKeyRef.current = requestKey
    const [, requestParamsKey] = JSON.parse(requestKey)

    api
      .get('/api/recommendations', {
        params: JSON.parse(requestParamsKey),
        signal: controller.signal,
      })
      .then((response) => {
        if (cancelled) return
        answers.set(requestKey, response.data)
        rememberProducts(response.data.items, JSON.parse(requestKey).at(-1))
        setResult({ key: requestKey, data: response.data, failed: false })
      })
      .catch(() => {
        if (cancelled) return
        // The blocks hide or fall back quietly; the rest of the page keeps working
        setResult({ key: requestKey, data: null, failed: true })
      })

    return () => {
      cancelled = true
      controller.abort()
      if (sentKeyRef.current === requestKey) sentKeyRef.current = null
    }
  }, [requestKey, isAuthLoading])

  const stored = answers.get(requestKey)
  const failed = !stored && result.key === requestKey && result.failed
  return {
    data: stored ?? result.data,
    failed,
    answered: !isAuthLoading && (Boolean(stored) || result.key === requestKey),
    isAuthLoading,
  }
}
