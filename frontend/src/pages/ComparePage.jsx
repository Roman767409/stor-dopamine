// Comparison screen: up to four products side by side, one row per property
import { useEffect, useEffectEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import api from '../api'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useCompare } from '../context/CompareContext'
import ConfirmModal from '../components/ConfirmModal'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import FavoriteButton from '../components/FavoriteButton'
import LoadingSkeleton from '../components/LoadingSkeleton'
import PageContainer from '../components/PageContainer'
import { getErrorKey } from '../utils/apiErrors'
import { formatDp } from '../utils/format'
import { isLanguageReload, makeRequestKey } from '../utils/requestKey'
import { NO_VALUE, collectSpecCodes, specLabel, specValue } from '../utils/specs'
import { btnSecondary, btnSmall, focusRing } from '../utils/styles'

// Widths of the table columns in rem: labels (on phones) and the least width of a product
const LABEL_WIDTH = 7
const PRODUCT_WIDTH = 11

// The label column stays in place while the table scrolls sideways
const labelCellClass =
  'sticky left-0 z-10 bg-white border-b border-gray-200 py-3 pr-3 text-left align-top text-xs sm:text-sm font-medium text-gray-600 break-words'
const cellClass = 'border-b border-gray-200 py-3 px-3 align-top text-sm break-words'

// 404: the product was deleted or deactivated; 422: the stored id is not a valid UUID
function isGone(reason) {
  const status = reason?.response?.status
  return status === 404 || status === 422
}

// Loads all products in parallel (there are at most four).
// `failure` is the first error other than "gone". Returns null if the loading was aborted.
async function loadProducts(ids, signal) {
  const results = await Promise.allSettled(
    ids.map((id) => api.get(`/api/products/${encodeURIComponent(id)}`, { signal }))
  )
  if (signal.aborted) return null

  const products = {}
  const goneIds = []
  let failure = null
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') products[ids[index]] = result.value.data
    else if (isGone(result.reason)) goneIds.push(ids[index])
    else failure ??= result.reason
  })
  return { products, goneIds, failure }
}

// Product picture, or the gray placeholder used in the catalog
function ProductImage({ url }) {
  const [isBroken, setIsBroken] = useState(false)
  const hasImage = /^https?:\/\//.test(url ?? '') && !isBroken
  return (
    <div className="bg-gray-200 rounded-xl aspect-square w-full max-w-40 overflow-hidden">
      {hasImage && (
        <img
          src={url}
          alt=""
          className="w-full h-full object-cover"
          onError={() => setIsBroken(true)}
        />
      )}
    </div>
  )
}

// "Add to cart", the heart and "Remove from comparison" of one column
function ProductActions({ product, onRemove }) {
  const { t } = useTranslation()
  const { addToCart } = useCart()
  const [isAdded, setIsAdded] = useState(false)

  // Hide the message 1.5 s after a click, the same as on the product page
  useEffect(() => {
    if (!isAdded) return
    const timer = setTimeout(() => setIsAdded(false), 1500)
    return () => clearTimeout(timer)
  }, [isAdded])

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            addToCart(product)
            setIsAdded(true)
          }}
          className={`bg-gray-900 hover:bg-gray-700 text-white rounded-full px-3 py-2 text-xs sm:text-sm font-medium ${focusRing}`}
        >
          {t('common.addToCart')}
        </button>
        <FavoriteButton productId={product.id} variant="plain" />
      </div>
      <button
        type="button"
        onClick={onRemove}
        className={`text-left text-xs text-gray-600 hover:underline rounded ${focusRing}`}
      >
        {t('compare.remove')}
      </button>
      <p role="status" className="text-sm font-medium text-green-700 min-h-5">
        {isAdded ? t('product.addedToCart') : ''}
      </p>
    </div>
  )
}

// Rows below the product names: { key, label, values, render? }, one text value per product.
// Rows are compared by `values`; `render(index)` replaces the plain text of a cell.
function buildRows(products, t) {
  const prices = products.map((product) => Number(product.price))
  const lowest = Math.min(...prices)
  // "Lowest price" makes sense only when there is something to compare it with
  const hasLowest = prices.some((price) => price !== lowest)
  const priceTexts = products.map((product) => formatDp(product.price))
  const descriptions = products.map((product) => product.description || NO_VALUE)

  return [
    {
      key: 'price',
      label: t('common.price'),
      values: priceTexts,
      render: (index) => (
        <div className="flex flex-col items-start gap-1">
          <span className="font-bold">{priceTexts[index]}</span>
          {hasLowest && prices[index] === lowest && (
            <span className="inline-block rounded-full bg-green-100 text-green-800 px-3 py-1 text-xs font-medium">
              {t('compare.lowestPrice')}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'category',
      label: t('common.category'),
      values: products.map((product) => product.category || NO_VALUE),
    },
    {
      key: 'seller',
      label: t('compare.soldBy'),
      values: products.map((product) => product.seller || NO_VALUE),
    },
    {
      key: 'description',
      label: t('compare.description'),
      values: descriptions,
      render: (index) => (
        <p className="line-clamp-3" title={descriptions[index]}>
          {descriptions[index]}
        </p>
      ),
    },
    ...collectSpecCodes(products).map((code) => ({
      key: `spec:${code}`,
      label: specLabel(code, t),
      values: products.map((product) => specValue(product, code)),
    })),
  ]
}

function hasDifferences(row) {
  return row.values.some((value) => value !== row.values[0])
}

function CompareTable({ products, onlyDifferences, onRemove }) {
  const { t } = useTranslation()
  const allRows = buildRows(products, t)
  const rows = onlyDifferences ? allRows.filter(hasDifferences) : allRows

  return (
    // Only this block scrolls sideways, not the page; tabIndex lets the keyboard scroll it.
    // relative: sr-only texts inside the cells stay within the scrolled area.
    <div
      role="region"
      aria-label={t('compare.title')}
      tabIndex={0}
      className={`relative overflow-x-auto ${focusRing}`}
    >
      <table
        className="w-full table-fixed border-separate border-spacing-0"
        style={{ minWidth: `${LABEL_WIDTH + products.length * PRODUCT_WIDTH}rem` }}
      >
        <colgroup>
          <col className="w-28 sm:w-44" />
          {products.map((product) => (
            <col key={product.id} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className={labelCellClass}>
              <span className="sr-only">{t('compare.property')}</span>
            </th>
            {products.map((product) => (
              <th key={product.id} scope="col" className={`${cellClass} text-left font-normal`}>
                <Link
                  to={`/product/${product.id}`}
                  className={`group flex flex-col gap-2 rounded-xl ${focusRing}`}
                >
                  <ProductImage key={product.image_url} url={product.image_url} />
                  <span className="font-semibold group-hover:underline">{product.title}</span>
                </Link>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row" className={labelCellClass}>
              <span className="sr-only">{t('compare.actions')}</span>
            </th>
            {products.map((product) => (
              <td key={product.id} className={cellClass}>
                <ProductActions product={product} onRemove={() => onRemove(product.id)} />
              </td>
            ))}
          </tr>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row" className={labelCellClass}>
                {row.label}
              </th>
              {products.map((product, index) => (
                <td key={product.id} className={cellClass}>
                  {row.render ? row.render(index) : row.values[index]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && (
        <p className="sticky left-0 py-4 text-sm text-gray-600">{t('compare.noDifferences')}</p>
      )}
    </div>
  )
}

function ComparePage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { ids, remove, clear } = useCompare()
  const [attempt, setAttempt] = useState(0)
  // Last loading result together with the key of the request it belongs to (error is a translation key)
  const [result, setResult] = useState({ key: null, products: {}, error: null })
  // How many unavailable products were dropped from the list on this visit
  const [goneCount, setGoneCount] = useState(0)
  const [onlyDifferences, setOnlyDifferences] = useState(false)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)

  // A new user, "Try again" or a language switch (texts are localized) starts a new loading;
  // removing a column does not
  const requestKey = makeRequestKey([user?.id ?? null, attempt], i18n.language)
  const hasIds = ids.length > 0
  // After a language switch the current table stays on screen until the new texts arrive
  const isLoading =
    hasIds && result.key !== requestKey && !isLanguageReload(result.key, requestKey)

  // Reads the ids at the moment the loading starts, without making them an effect dependency
  const getIdsToLoad = useEffectEvent(() => ids)
  const dropGoneProducts = useEffectEvent((goneIds) => {
    goneIds.forEach((id) => remove(id))
    setGoneCount((value) => value + goneIds.length)
  })

  useEffect(() => {
    const idsToLoad = getIdsToLoad()
    if (idsToLoad.length === 0) return

    const controller = new AbortController()

    loadProducts(idsToLoad, controller.signal).then((loaded) => {
      if (!loaded) return
      // Deleted or deactivated products leave the comparison for good
      if (loaded.goneIds.length > 0) dropGoneProducts(loaded.goneIds)
      setResult({
        key: requestKey,
        products: loaded.products,
        error: loaded.failure ? getErrorKey(loaded.failure, 'compare.loadError') : null,
      })
    })

    return () => {
      controller.abort()
    }
  }, [requestKey])

  function handleClear() {
    clear()
    setIsConfirmOpen(false)
  }

  // Columns follow the order in which the products were added; a removed one hides at once
  const products = ids.map((id) => result.products[id]).filter(Boolean)
  const canCompare = products.length > 1

  let content
  if (isLoading) {
    content = <LoadingSkeleton variant="cards" count={ids.length} />
  } else if (hasIds && result.error) {
    content = <ErrorState message={t(result.error)} onRetry={() => setAttempt((value) => value + 1)} />
  } else if (products.length === 0) {
    content = (
      <EmptyState
        title={t('compare.emptyTitle')}
        text={t('compare.emptyText')}
        actionLabel={t('common.goToShop')}
        onAction={() => navigate('/shop')}
      />
    )
  } else {
    content = (
      <>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p className="text-sm text-gray-600" aria-live="polite">
            {t('common.productsCount', { count: products.length })}
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            {canCompare && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={onlyDifferences}
                  onChange={(event) => setOnlyDifferences(event.target.checked)}
                  className={`w-4 h-4 accent-gray-900 ${focusRing}`}
                />
                {t('compare.onlyDifferences')}
              </label>
            )}
            <button type="button" onClick={() => setIsConfirmOpen(true)} className={btnSmall}>
              {t('compare.clearAll')}
            </button>
          </div>
        </div>

        {!canCompare && (
          <div className="mb-6 flex flex-wrap items-center gap-4">
            <p className="font-medium">{t('compare.addOneMoreToCompare')}</p>
            <button type="button" onClick={() => navigate('/shop')} className={btnSecondary}>
              {t('common.goToShop')}
            </button>
          </div>
        )}

        <CompareTable
          products={products}
          onlyDifferences={canCompare && onlyDifferences}
          onRemove={remove}
        />
      </>
    )
  }

  return (
    <PageContainer title={t('compare.title')}>
      {goneCount > 0 && (
        <p role="status" className="-mt-4 mb-6 text-sm text-gray-600">
          {t('compare.goneNotice', { count: goneCount })}
        </p>
      )}
      {content}
      {isConfirmOpen && (
        <ConfirmModal
          title={t('compare.confirmTitle')}
          text={t('compare.confirmText')}
          confirmLabel={t('compare.clearAll')}
          onConfirm={handleClear}
          onCancel={() => setIsConfirmOpen(false)}
        />
      )}
    </PageContainer>
  )
}

export default ComparePage
