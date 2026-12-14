// Catalog (screenshots 03-08): a top row with the filters toggle, breadcrumbs, the search pill
// and the sort button; the filters panel (categories with counts, price slider, Apply, Reset)
// that can be collapsed (05); the product grid with pagination; skeletons while loading (06).
// Categories apply at once, the price range on "Apply". ?category=<slug> in the address opens
// the catalog with that category (links from the home page).
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import api from '../api'
import Breadcrumbs from '../components/Breadcrumbs'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import LoadingSkeleton from '../components/LoadingSkeleton'
import Pagination from '../components/Pagination'
import PriceRange from '../components/PriceRange'
import ProductCard from '../components/ProductCard'
import ServerWakingBanner from '../components/ServerWakingBanner'
import Button from '../components/ui/Button'
import Dropdown from '../components/ui/Dropdown'
import IconButton from '../components/ui/IconButton'
import { IconFilters, IconSearch, IconSort } from '../components/ui/icons'
import { useFilteredCategoryCounts } from '../hooks/useFilteredCategoryCounts'
import { getErrorKey } from '../utils/apiErrors'
import { rememberProducts } from '../utils/productCache'
import { isLanguageReload, makeRequestKey } from '../utils/requestKey'

const PAGE_SIZE = 12
// Після цього часу очікування показуємо банер «сервер прокидається»
const SLOW_REQUEST_MS = 3000
// Затримка перед відправкою пошукового запиту
const SEARCH_DEBOUNCE_MS = 400
// Upper end of the price slider until the most expensive product is known
const FALLBACK_HIGHEST_PRICE = 1000

// `key` is the translation key of the label
const SORT_OPTIONS = [
  { value: 'title_asc', key: 'shop.sortNameAsc' },
  { value: 'price_asc', key: 'shop.sortPriceAsc' },
  { value: 'price_desc', key: 'shop.sortPriceDesc' },
]

const EMPTY_FILTERS = { search: '', category: '', minPrice: '', maxPrice: '', sort: 'title_asc' }

// Grid of the cards: one more column when the filters panel is collapsed
const GRID_WITH_FILTERS = 'grid-cols-1 min-[300px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-6'
const GRID_FULL = 'grid-cols-1 min-[300px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-6'

// Search and price params without the empty ones: the filters the category counters follow
function buildFilterParams(filters, q) {
  const params = {}
  if (q) params.q = q
  if (filters.minPrice !== '') params.min_price = filters.minPrice
  if (filters.maxPrice !== '') params.max_price = filters.maxPrice
  return params
}

// Збирає параметри запиту, пропускаючи порожні значення
function buildParams(filters, q, page) {
  const params = { page, page_size: PAGE_SIZE, sort: filters.sort, ...buildFilterParams(filters, q) }
  if (filters.category) params.category = filters.category
  return params
}

// Slider step: about a hundred steps over the whole range, in round numbers
function priceStep(highest) {
  if (highest <= 1000) return 10
  if (highest <= 10000) return 50
  return 100
}

// The slider position of the applied price filter ('' = no limit)
function priceRangeOf(filters, highest) {
  const from = filters.minPrice === '' ? 0 : Math.min(Number(filters.minPrice), highest)
  const to = filters.maxPrice === '' ? highest : Math.min(Number(filters.maxPrice), highest)
  return [from, Math.max(from, to)]
}

// Filters are open from 1024px up and collapsed on phones and tablets
function wideScreen() {
  return typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches
}

function ShopPage() {
  const { t, i18n } = useTranslation()
  const language = i18n.language
  const [searchParams] = useSearchParams()
  const [filters, setFilters] = useState(() => ({ ...EMPTY_FILTERS, category: searchParams.get('category') ?? '' }))
  // Пошуковий рядок, який реально пішов у запит (оновлюється із затримкою)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  // Остання відповідь сервера разом із ключем запиту, якому вона належить (error — ключ перекладу)
  const [result, setResult] = useState({ key: null, items: [], total: 0, error: null })
  const [slowKey, setSlowKey] = useState(null)
  // Categories for the filter; stays empty (only "All products") if the request fails
  const [categories, setCategories] = useState([])
  const [filtersOpen, setFiltersOpen] = useState(wideScreen)
  // Price of the most expensive product: the right end of the slider
  const [highestPrice, setHighestPrice] = useState(null)
  const highest = highestPrice ?? FALLBACK_HIGHEST_PRICE
  // Slider position before "Apply"; follows the applied filter when that changes (Reset, bounds)
  const appliedRange = priceRangeOf(filters, highest)
  const appliedKey = appliedRange.join('-')
  const [draft, setDraft] = useState({ key: appliedKey, range: appliedRange })
  if (draft.key !== appliedKey) {
    setDraft({ key: appliedKey, range: appliedRange })
  }

  const params = buildParams(filters, query, page)
  const requestKey = makeRequestKey([params, attempt], language)
  // Поки відповідь не збігається з поточним запитом, вважаємо, що йде завантаження
  const isLoading = result.key !== requestKey
  // After a language switch the current cards stay on screen until the new titles arrive
  const showSkeleton = isLoading && !isLanguageReload(result.key, requestKey)
  const isSlow = isLoading && slowKey === requestKey

  // Load the category list (again after a language switch: names are localized).
  // The filter keeps its value: options are keyed and selected by slug.
  // A failure must not block the product list.
  useEffect(() => {
    const controller = new AbortController()
    let cancelled = false
    api
      .get('/api/categories', { signal: controller.signal })
      .then((response) => {
        if (!cancelled) setCategories(response.data)
      })
      .catch(() => {
        // Keep only "All products" (or the names already loaded) in the filter
      })
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [language])

  // The most expensive product sets the range of the price slider (once per visit)
  useEffect(() => {
    const controller = new AbortController()
    api
      .get('/api/products', { params: { page: 1, page_size: 1, sort: 'price_desc' }, signal: controller.signal })
      .then((response) => {
        const top = Number(response.data.items?.[0]?.price)
        if (top > 0) {
          const step = priceStep(top)
          setHighestPrice(Math.ceil(top / step) * step)
        }
      })
      .catch(() => {
        // The slider keeps the fallback range
      })
    return () => controller.abort()
  }, [])

  // Пошук відправляємо не на кожну літеру, а після паузи в наборі
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(filters.search.trim())
      setPage(1)
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [filters.search])

  useEffect(() => {
    // Прапорець відкидає відповідь, якщо фільтри змінилися, поки йшов запит
    let cancelled = false
    const [requestParams] = JSON.parse(requestKey)

    api
      .get('/api/products', { params: requestParams })
      .then((response) => {
        if (cancelled) return
        const { items, total } = response.data
        // The cards' products serve the cart and the comparison titles too (no request per id)
        rememberProducts(items, JSON.parse(requestKey).at(-1))
        setResult({ key: requestKey, items, total, error: null })
        // Якщо товарів стало менше, повертаємося на останню наявну сторінку
        const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE))
        if (requestParams.page > lastPage) setPage(lastPage)
      })
      .catch((error) => {
        if (cancelled) return
        setResult({
          key: requestKey,
          items: [],
          total: 0,
          error: getErrorKey(error, 'shop.loadError'),
        })
      })

    // Якщо запит триває довше 3 с, вмикаємо банер про повільний сервер
    const slowTimer = setTimeout(() => setSlowKey(requestKey), SLOW_REQUEST_MS)

    return () => {
      cancelled = true
      clearTimeout(slowTimer)
    }
  }, [requestKey])

  const { items: products, total, error } = result
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  // Counters of the filter: the products found in each category, or all its products without filters
  const filteredCounts = useFilteredCategoryCounts(buildFilterParams(filters, query))
  const countOf = (category) => (filteredCounts ? (filteredCounts[category.slug] ?? 0) : (category.products_count ?? 0))
  const allCount = categories.reduce((sum, category) => sum + countOf(category), 0)
  const currentCategory = categories.find((category) => category.slug === filters.category)
  const step = priceStep(highest)

  function handleRetry() {
    setAttempt((value) => value + 1)
  }

  function updateFilter(name, value) {
    setFilters((prev) => ({ ...prev, [name]: value }))
    // Для пошуку сторінку скидає debounce — разом із відправкою нового запиту
    if (name !== 'search') setPage(1)
  }

  // The slider ends mean "no limit"
  function applyPrice() {
    const [from, to] = draft.range
    setFilters((prev) => ({
      ...prev,
      minPrice: from > 0 ? String(from) : '',
      maxPrice: to < highest ? String(to) : '',
    }))
    setPage(1)
  }

  function resetFilters() {
    setFilters(EMPTY_FILTERS)
    setQuery('')
    setPage(1)
  }

  function changePage(next) {
    setPage(next)
    // Back to the top of the list; no animation for people who asked for less motion
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
  }

  const breadcrumbs = [
    { label: t('header.home'), to: '/' },
    { label: t('shop.title'), to: '/shop' },
    { label: currentCategory ? currentCategory.name : t('shop.allProducts') },
  ]

  return (
    <main className="page-column pt-6 pb-16 sm:pt-[33px]">
      <h1 className="sr-only">{t('shop.title')}</h1>

      {/* Top row: filters toggle + breadcrumbs · search (centered) · sort */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)_minmax(0,1fr)]">
        <div className="flex min-w-0 items-center gap-3">
          <IconButton
            label={filtersOpen ? t('shop.hideFilters') : t('shop.showFilters')}
            icon={<IconFilters />}
            aria-expanded={filtersOpen}
            aria-controls={filtersOpen ? 'shop-filters' : undefined}
            onClick={() => setFiltersOpen(!filtersOpen)}
          />
          <Breadcrumbs items={breadcrumbs} className="min-w-0" />
        </div>
        <div className="col-span-2 row-start-2 lg:col-span-1 lg:col-start-2 lg:row-start-1">
          <label htmlFor="shop-search" className="sr-only">
            {t('common.search')}
          </label>
          <div className="field-pill">
            <IconSearch />
            <input
              id="shop-search"
              type="search"
              placeholder={t('shop.searchPlaceholder')}
              maxLength={100}
              value={filters.search}
              onChange={(event) => updateFilter('search', event.target.value)}
            />
          </div>
        </div>
        <div className="flex justify-end lg:col-start-3 lg:row-start-1">
          <Dropdown
            id="shop-sort"
            label={t('shop.sortBy')}
            hideLabel
            icon={<IconSort />}
            align="end"
            value={filters.sort}
            options={SORT_OPTIONS.map((option) => ({ value: option.value, label: t(option.key) }))}
            onChange={(value) => updateFilter('sort', value)}
            menuClassName="min-w-52"
          />
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-start">
        {filtersOpen && (
          <aside
            id="shop-filters"
            aria-label={t('shop.filters')}
            className="glass rounded-3xl p-5 lg:sticky lg:top-4 lg:w-60 lg:shrink-0"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-h4">{t('shop.filters')}</h2>
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-sm text-label-m font-semibold text-secondary hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                {t('shop.reset')}
              </button>
            </div>

            <div role="group" aria-labelledby="shop-category-label" className="mt-4 flex flex-col gap-0.5">
              <p id="shop-category-label" className="field-label mb-1">
                {t('common.category')}
              </p>
              <button
                type="button"
                className={`filter-option ${categories.length > 0 && allCount === 0 ? 'is-empty' : ''}`}
                aria-pressed={!filters.category}
                onClick={() => updateFilter('category', '')}
              >
                <span>{t('shop.allProducts')}</span>
                {categories.length > 0 && <span>{allCount}</span>}
              </button>
              {categories.map((category) => (
                <button
                  key={category.slug}
                  type="button"
                  className={`filter-option ${countOf(category) === 0 ? 'is-empty' : ''}`}
                  aria-pressed={filters.category === category.slug}
                  onClick={() => updateFilter('category', category.slug)}
                >
                  <span className="min-w-0 break-words">{category.name}</span>
                  <span>{countOf(category)}</span>
                </button>
              ))}
            </div>

            <div className="menu-divider my-4" />

            <PriceRange
              id="shop-price"
              lowest={0}
              highest={highest}
              step={step}
              value={draft.range}
              onChange={(range) => setDraft({ key: appliedKey, range })}
            />
            <Button onClick={applyPrice} className="mt-5 w-full">
              {t('shop.apply')}
            </Button>
          </aside>
        )}

        <div className="min-w-0 flex-1">
          {isSlow && <ServerWakingBanner />}
          {showSkeleton && (
            <LoadingSkeleton variant="cards" gridClassName={filtersOpen ? GRID_WITH_FILTERS : GRID_FULL} />
          )}

          {!showSkeleton && error && <ErrorState message={t(error)} onRetry={handleRetry} />}

          {!showSkeleton && !error && (
            <>
              <p className="mb-4 text-caption text-secondary" aria-live="polite">
                {t('common.productsCount', { count: total })}
              </p>

              {products.length === 0 ? (
                <EmptyState
                  icon={<IconSearch />}
                  title={t('shop.nothingFound')}
                  text={t('shop.nothingFoundText')}
                  actionLabel={t('common.resetFilters')}
                  onAction={resetFilters}
                />
              ) : (
                <>
                  <div className={`grid ${filtersOpen ? GRID_WITH_FILTERS : GRID_FULL}`}>
                    {products.map((product) => (
                      <ProductCard key={product.id} product={product} />
                    ))}
                  </div>
                  <Pagination page={page} totalPages={totalPages} onChange={changePage} className="mt-10" />
                </>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  )
}

export default ShopPage
