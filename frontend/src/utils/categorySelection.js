// "Popular categories" on the home page: which categories to show and in what order.
//
// - Personalized: categories from the user's history come first. Weights as in the backend
//   recommendations: purchased 3, favorite 2, compared 2, cart 1. Purchases are known from the
//   recommendation reasons (category_purchased); favorites, comparison and cart from the lists
//   in the browser. Ties keep the order of the recommendations (the backend sorts by weight).
// - The free places (and everything for a guest) take a shuffled order: deterministic from a
//   seed kept in sessionStorage, so it stays the same for the whole visit (reloads, going back
//   home) and changes only in a new browser session.

export const SHOWN_CATEGORIES = 6
const SEED_KEY = 'home-categories-seed'

export const SIGNAL_WEIGHTS = { purchased: 3, favorite: 2, compared: 2, cart: 1 }
const REASON_WEIGHTS = {
  category_purchased: SIGNAL_WEIGHTS.purchased,
  category_favorite: SIGNAL_WEIGHTS.favorite,
  category_compared: SIGNAL_WEIGHTS.compared,
  category_cart: SIGNAL_WEIGHTS.cart,
}

// Used when sessionStorage is not available (private mode): one seed per page load
let fallbackSeed = null

function randomSeed() {
  return Math.floor(Math.random() * 2 ** 32) >>> 0
}

// The seed of this browser session
export function sessionSeed() {
  try {
    const saved = Number.parseInt(sessionStorage.getItem(SEED_KEY) ?? '', 10)
    if (Number.isFinite(saved)) return saved >>> 0
    const seed = randomSeed()
    sessionStorage.setItem(SEED_KEY, String(seed))
    return seed
  } catch {
    fallbackSeed ??= randomSeed()
    return fallbackSeed
  }
}

// mulberry32: a small deterministic generator, numbers in [0, 1)
function generator(seed) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

// Fisher-Yates over the slugs sorted first, so the same seed gives the same order
export function shuffledSlugs(slugs, seed) {
  const random = generator(seed)
  const list = [...slugs].sort()
  for (let index = list.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1))
    ;[list[index], list[other]] = [list[other], list[index]]
  }
  return list
}

// Weight per category slug from the history.
// recommendations: GET /api/recommendations answer (or null); lists: category slugs of the
// favorites, the compared products and the cart lines in the browser.
export function categoryWeights(recommendations, { favorites = [], compared = [], cart = [] }) {
  const weights = new Map()
  const order = new Map()
  const add = (slug, weight) => {
    if (!slug) return
    weights.set(slug, (weights.get(slug) ?? 0) + weight)
  }

  // Reasons of the recommended products: the strongest signal of each category
  const reasonWeight = new Map()
  if (recommendations?.strategy === 'personalized') {
    recommendations.items.forEach((item, index) => {
      const weight = REASON_WEIGHTS[item.reason]
      if (!weight || !item.category_slug) return
      if (!order.has(item.category_slug)) order.set(item.category_slug, index)
      reasonWeight.set(item.category_slug, Math.max(reasonWeight.get(item.category_slug) ?? 0, weight))
      if (item.reason === 'category_purchased' && !weights.has(item.category_slug)) {
        add(item.category_slug, SIGNAL_WEIGHTS.purchased)
      }
    })
  }
  favorites.forEach((slug) => add(slug, SIGNAL_WEIGHTS.favorite))
  compared.forEach((slug) => add(slug, SIGNAL_WEIGHTS.compared))
  cart.forEach((slug) => add(slug, SIGNAL_WEIGHTS.cart))
  // A signal the browser lists do not show (e.g. older favorites) still counts with its reason
  for (const [slug, weight] of reasonWeight) {
    if ((weights.get(slug) ?? 0) < weight) weights.set(slug, weight)
  }
  return { weights, order }
}

// The shown slugs: personal ones first (heaviest first), then the shuffled rest.
// available: slugs of the categories with active products.
export function selectCategories(available, seed, history = null, count = SHOWN_CATEGORIES) {
  const shuffled = shuffledSlugs(available, seed)
  const position = new Map(shuffled.map((slug, index) => [slug, index]))
  let personal = []
  if (history) {
    const { weights, order } = history
    personal = available
      .filter((slug) => (weights.get(slug) ?? 0) > 0)
      .sort(
        (a, b) =>
          weights.get(b) - weights.get(a) ||
          (order.get(a) ?? Infinity) - (order.get(b) ?? Infinity) ||
          position.get(a) - position.get(b)
      )
  }
  const chosen = personal.slice(0, count)
  for (const slug of shuffled) {
    if (chosen.length >= count) break
    if (!chosen.includes(slug)) chosen.push(slug)
  }
  return { slugs: chosen, personalized: personal.length > 0 }
}
