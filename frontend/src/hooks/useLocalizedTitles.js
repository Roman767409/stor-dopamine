// Current-language product titles for lists kept on the client (the cart, the comparison bar).
// The cart in localStorage holds a snapshot of the title in the language it was added in;
// the real title comes from the shared product cache (utils/productCache.js): a product already
// seen in a list or on another page is not requested again, the rest once per session.
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cachedProduct, loadProduct } from '../utils/productCache'

// How many product requests run in parallel
const BATCH_SIZE = 6

// Returns titleOf(id, fallback): the title in the current UI language,
// or `fallback` (the stored snapshot) until it is loaded or if the product is gone
export function useLocalizedTitles(ids) {
  const { i18n } = useTranslation()
  const language = i18n.language
  const idsKey = JSON.stringify([...new Set(ids)].sort())
  // Bumped when new products land in the shared cache, to re-render with them
  const [, setLoadedCount] = useState(0)

  useEffect(() => {
    const missing = JSON.parse(idsKey).filter((id) => cachedProduct(id, language) === undefined)
    if (missing.length === 0) return undefined

    let cancelled = false
    async function loadAll() {
      for (let start = 0; start < missing.length; start += BATCH_SIZE) {
        const batch = missing.slice(start, start + BATCH_SIZE)
        // Other errors are not cached, so the next visit tries again
        await Promise.allSettled(batch.map((id) => loadProduct(id, language)))
        if (cancelled) return
        setLoadedCount((count) => count + batch.length)
      }
    }
    loadAll()

    return () => {
      cancelled = true
    }
  }, [idsKey, language])

  return function titleOf(id, fallback) {
    return cachedProduct(id, language)?.title ?? fallback
  }
}
