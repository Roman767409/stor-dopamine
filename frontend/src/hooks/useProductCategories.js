// Category slugs of products the browser knows only by id (favorites, comparison).
// Read from the shared product cache (utils/productCache.js; the slug does not depend on the
// language, so a product cached in any language will do); only unknown products are requested,
// once per session and together with the other users of the cache (e.g. the comparison bar).
//
// Returns { categoryOf(id) -> slug | null | undefined, loaded }: loaded = every id has its answer
// (or its request failed).
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cachedProductAnyLanguage, loadProduct } from '../utils/productCache'

// How many product requests run in parallel
const BATCH_SIZE = 6

export default function useProductCategories(ids) {
  const { i18n } = useTranslation()
  const language = i18n.language
  const idsKey = JSON.stringify([...new Set(ids)].sort())
  // Ids whose request failed in this view (network error), with the ids they belong to
  const [failed, setFailed] = useState({ key: idsKey, ids: [] })
  // Bumped when answers land in the shared cache, to re-render with them
  const [, setLoadedCount] = useState(0)

  useEffect(() => {
    const missing = JSON.parse(idsKey).filter((id) => cachedProductAnyLanguage(id) === undefined)
    if (missing.length === 0) return undefined
    let cancelled = false
    async function loadAll() {
      for (let start = 0; start < missing.length; start += BATCH_SIZE) {
        const batch = missing.slice(start, start + BATCH_SIZE)
        const results = await Promise.allSettled(batch.map((id) => loadProduct(id, language)))
        if (cancelled) return
        const errors = batch.filter((id, index) => results[index].status === 'rejected' && cachedProductAnyLanguage(id) === undefined)
        if (errors.length > 0) setFailed((current) => ({ key: idsKey, ids: [...(current.key === idsKey ? current.ids : []), ...errors] }))
        setLoadedCount((count) => count + 1)
      }
    }
    loadAll()
    return () => {
      cancelled = true
    }
  }, [idsKey, language])

  const failedIds = failed.key === idsKey ? failed.ids : []
  return {
    categoryOf: (id) => {
      const product = cachedProductAnyLanguage(id)
      return product === undefined ? undefined : (product?.category_slug ?? null)
    },
    loaded: JSON.parse(idsKey).every((id) => cachedProductAnyLanguage(id) !== undefined || failedIds.includes(id)),
  }
}
