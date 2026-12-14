// How many products every category has under the current search and price filters, for the
// counters in the shop filters. GET /api/categories counts all active products and knows
// nothing about the filters, so the filtered list is read here without the category filter and
// counted by category: one request per PAGE_SIZE products found.
import { useEffect, useState } from 'react'
import api from '../api'

// The largest page the products API allows
const PAGE_SIZE = 50

async function loadCounts(filterParams, signal) {
  const loadPage = (page) =>
    api
      .get('/api/products', { params: { ...filterParams, page, page_size: PAGE_SIZE }, signal })
      .then((response) => response.data)

  const first = await loadPage(1)
  const pageCount = Math.ceil(first.total / PAGE_SIZE)
  const rest = await Promise.all(Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) => loadPage(index + 2)))

  const counts = {}
  for (const { items } of [first, ...rest]) {
    for (const { category_slug: slug } of items) counts[slug] = (counts[slug] ?? 0) + 1
  }
  return counts
}

// filterParams: the request params { q, min_price, max_price }, only those that are set.
// Returns { slug: count } (a missing slug means 0), or null when no filter is set, the first
// counts are still loading or the request failed: the caller then shows the catalog totals.
// After a change of the filters the previous counts stay until the new ones arrive.
export function useFilteredCategoryCounts(filterParams) {
  const filtersKey = Object.keys(filterParams).length > 0 ? JSON.stringify(filterParams) : null
  const [counts, setCounts] = useState(null)

  // No filters: forget the old counts, so they do not flash when the next filter is set
  if (filtersKey === null && counts !== null) setCounts(null)

  useEffect(() => {
    if (filtersKey === null) return undefined
    const controller = new AbortController()
    loadCounts(JSON.parse(filtersKey), controller.signal)
      .then((loaded) => {
        if (!controller.signal.aborted) setCounts(loaded)
      })
      .catch(() => {
        if (!controller.signal.aborted) setCounts(null)
      })
    return () => controller.abort()
  }, [filtersKey])

  return counts
}
