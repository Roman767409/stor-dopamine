// Shared session cache of products, by UI language and id ("en:<id>").
//
// GET /api/products/{id} and the product lists (catalog, recommendations, "You may also like")
// return the same fields, so every product seen in a list is stored here and the hooks and pages
// that need it do not ask for it again. A request for the same product in the same language is
// sent only once at a time.
//
// - cachedProduct(id, language): the product, null when it is gone (404 / 422), undefined
//   when it is not known yet.
// - loadProduct(id, language, { maxAge }): the cached product if it is not older than `maxAge`
//   ms (default: any age, for titles and categories), otherwise one request (joining a request
//   already in flight). Pages that show prices pass FRESH_MS. Resolves with the product,
//   rejects with the request error (a gone product is cached as null and rejects with 404).
import api from '../api'

// How long a cached product counts as fresh for pages with prices (favorites, comparison)
export const FRESH_MS = 60 * 1000

// key -> { product, at }
const products = new Map()
const pending = new Map()

function cacheKey(language, id) {
  return `${language}:${id}`
}

function isGoneError(error) {
  const status = error?.response?.status
  return status === 404 || status === 422
}

function store(language, id, product) {
  products.set(cacheKey(language, id), { product, at: Date.now() })
}

export function cachedProduct(id, language) {
  return products.get(cacheKey(language, id))?.product
}

// The product in any language (for fields that do not depend on it, e.g. category_slug)
export function cachedProductAnyLanguage(id) {
  let gone = false
  for (const [key, entry] of products) {
    if (!key.endsWith(`:${id}`)) continue
    if (entry.product) return entry.product
    gone = true
  }
  return gone ? null : undefined
}

// Products of a list answer, in the language of that request
export function rememberProducts(items, language) {
  for (const item of items ?? []) {
    if (item?.id) store(language, item.id, item)
  }
}

export function loadProduct(id, language, { maxAge = Infinity } = {}) {
  const key = cacheKey(language, id)
  const entry = products.get(key)
  if (entry && Date.now() - entry.at <= maxAge) {
    // A gone product answers like the server did (404), so callers handle both the same way
    return entry.product
      ? Promise.resolve(entry.product)
      : Promise.reject(Object.assign(new Error('gone'), { response: { status: 404 } }))
  }
  if (!pending.has(key)) {
    const request = api
      // Explicit language: the answer is stored under it even if the UI language changes meanwhile
      .get(`/api/products/${encodeURIComponent(id)}`, { headers: { 'Accept-Language': language } })
      .then(
        (response) => {
          store(language, id, response.data)
          return response.data
        },
        (error) => {
          if (isGoneError(error)) store(language, id, null)
          throw error
        }
      )
      .finally(() => pending.delete(key))
    pending.set(key, request)
  }
  return pending.get(key)
}
