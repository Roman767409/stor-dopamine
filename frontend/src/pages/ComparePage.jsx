// Comparison screen: up to MAX_COMPARE products side by side, one row per property
import { useEffect, useEffectEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useCompare } from '../context/CompareContext'
import ConfirmModal from '../components/ConfirmModal'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import FavoriteButton from '../components/FavoriteButton'
import LoadingSkeleton from '../components/LoadingSkeleton'
import PageContainer from '../components/PageContainer'
import ProductImage from '../components/ProductImage'
import { Badge } from '../components/ui/Badge'
import Button from '../components/ui/Button'
import Checkbox from '../components/ui/Checkbox'
import IconButton from '../components/ui/IconButton'
import { IconClose, IconCompare } from '../components/ui/icons'
import { useToast } from '../context/ToastContext'
import { getErrorKey } from '../utils/apiErrors'
import { FRESH_MS, loadProduct } from '../utils/productCache'
import { formatDp } from '../utils/format'
import { isLanguageReload, makeRequestKey } from '../utils/requestKey'
import { NO_VALUE, collectSpecCodes, specLabel, specValue } from '../utils/specs'
import { focusRing } from '../utils/styles'

// Widths of the table columns: labels and the least width of a product
const COLUMN_WIDTHS =
  '[--label-col:7.5rem] [--product-col:11rem] sm:[--label-col:12.5rem] sm:[--product-col:12.5rem]'

// The label column stays in place while the table scrolls sideways. Its fill has to hide the
// products passing under it, so the whole table has the same plain page color (see CompareTable).
const labelCellClass =
  'sticky left-0 z-10 bg-page border-b border-input/35 py-3 pl-4 sm:pl-6 pr-3 text-left align-top text-caption sm:text-body-s font-normal text-secondary break-words'
const cellClass =
  'border-b border-input/35 py-3 px-3 last:pr-4 sm:last:pr-6 align-top text-body-s break-words'

// 404: the product was deleted or deactivated; 422: the stored id is not a valid UUID
function isGone(reason) {
  const status = reason?.response?.status
  return status === 404 || status === 422
}

// Loads all products in parallel (there are at most MAX_COMPARE).
// Through the shared product cache: a product seen in a list in the last minute (e.g. on the
// catalog page) is not requested again, and a request already in flight is joined.
// `failure` is the first error other than "gone". Returns null if the loading was aborted.
async function loadProducts(ids, language, signal) {
  const results = await Promise.allSettled(
    ids.map((id) => loadProduct(id, language, { maxAge: FRESH_MS }))
  )
  if (signal.aborted) return null

  const products = {}
  const goneIds = []
  let failure = null
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') products[ids[index]] = result.value
    else if (isGone(result.reason)) goneIds.push(ids[index])
    else failure ??= result.reason
  })
  return { products, goneIds, failure }
}

// "Add to cart" and the heart of one column (bottom row of the table)
function ProductActions({ product }) {
  const { t } = useTranslation()
  const { addToCart } = useCart()
  const toast = useToast()

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        size="s"
        className="px-4"
        onClick={() => {
          addToCart(product)
          toast.success(t('product.addedToCart'))
        }}
        aria-label={t('product.addNamed', { title: product.title })}
      >
        {t('common.addToCart')}
      </Button>
      <FavoriteButton productId={product.id} variant="plain" />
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
          <span className="font-semibold">{priceTexts[index]}</span>
          {hasLowest && prices[index] === lowest && (
            <Badge>{t('compare.lowestPrice')}</Badge>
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
    // The frame does not scroll, so its edge always goes around everything that is visible.
    // Plain page color instead of the glass tint: the sticky label cells match it exactly.
    <div className="glass rounded-3xl bg-page bg-none">
      {/* Only this block scrolls sideways, not the page; tabIndex lets the keyboard scroll it.
          relative: sr-only texts inside the cells stay within the scrolled area.
          isolate: the sticky column stays under the edge of the frame. */}
      <div
        role="region"
        aria-label={t('compare.title')}
        tabIndex={0}
        className={`relative isolate overflow-x-auto rounded-[inherit] py-4 sm:py-6 ${focusRing}`}
      >
        <table
          className={`w-full table-fixed border-separate border-spacing-0 ${COLUMN_WIDTHS}`}
          style={{ minWidth: `calc(var(--label-col) + ${products.length} * var(--product-col))` }}
        >
          <colgroup>
            <col className="w-(--label-col)" />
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
                  <div className="relative max-w-44">
                    <ProductImage url={product.image_url} title={product.title} categorySlug={product.category_slug} />
                    <IconButton
                      label={`${t('compare.remove')}: ${product.title}`}
                      icon={<IconClose />}
                      onClick={() => onRemove(product.id)}
                      className="glass-overlay absolute right-2 top-2 !h-8 !w-8"
                    />
                  </div>
                  <Link
                    to={`/product/${product.id}`}
                    className={`mt-3 block text-body-m font-bold hover:underline rounded-sm ${focusRing}`}
                  >
                    {product.title}
                  </Link>
                  <p className="mt-1 text-price text-accent">{formatDp(product.price)}</p>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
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
            <tr>
              <th scope="row" className={`${labelCellClass} border-b-0`}>
                <span className="sr-only">{t('compare.actions')}</span>
              </th>
              {products.map((product) => (
                <td key={product.id} className={`${cellClass} border-b-0 pt-5`}>
                  <ProductActions product={product} />
                </td>
              ))}
            </tr>
          </tbody>
        </table>
        {rows.length === 0 && (
          <p className="sticky left-0 px-4 py-4 sm:px-6 text-body-s text-secondary">{t('compare.noDifferences')}</p>
        )}
      </div>
    </div>
  )
}

function ComparePage() {
  const { t, i18n } = useTranslation()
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

    loadProducts(idsToLoad, JSON.parse(requestKey).at(-1), controller.signal).then((loaded) => {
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

  // Nothing to compare: only the centered empty state, its title is the page heading (19)
  if (!isLoading && !(hasIds && result.error) && products.length === 0) {
    return (
      <PageContainer>
        {goneCount > 0 && (
          <p role="status" className="pt-2 text-center text-body-s text-secondary">
            {t('compare.goneNotice', { count: goneCount })}
          </p>
        )}
        <EmptyState
          icon={<IconCompare />}
          headingLevel="h1"
          title={t('compare.emptyTitle')}
          text={t('compare.emptyText')}
          actionLabel={t('common.goToShop')}
          actionTo="/shop"
        />
      </PageContainer>
    )
  }

  let content
  if (isLoading) {
    content = <LoadingSkeleton variant="cards" count={ids.length} gridClassName="grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6" />
  } else if (hasIds && result.error) {
    content = <ErrorState message={t(result.error)} onRetry={() => setAttempt((value) => value + 1)} />
  } else {
    content = (
      <>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p className="text-caption text-secondary" aria-live="polite">
            {t('common.productsCount', { count: products.length })}
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            {canCompare && (
              <Checkbox
                label={t('compare.onlyDifferences')}
                checked={onlyDifferences}
                onChange={(event) => setOnlyDifferences(event.target.checked)}
              />
            )}
          </div>
        </div>

        {!canCompare && (
          <div className="mb-6 flex flex-wrap items-center gap-4 rounded-2xl bg-accent-soft px-4 py-3">
            <p className="text-body-m font-semibold">{t('compare.addOneMoreToCompare')}</p>
            <Button as={Link} to="/shop" variant="secondary" size="s">
              {t('common.goToShop')}
            </Button>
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
    <PageContainer
      title={t('compare.title')}
      actions={
        products.length > 0 && (
          <Button variant="secondary" size="s" onClick={() => setIsConfirmOpen(true)}>
            {t('compare.clearAll')}
          </Button>
        )
      }
    >
      {goneCount > 0 && (
        <p role="status" className="-mt-2 mb-6 text-body-s text-secondary">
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
