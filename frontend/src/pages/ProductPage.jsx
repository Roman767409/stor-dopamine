// Product screen (screenshots 09, 10): breadcrumbs, the big photo, category badge, title,
// seller, price, description, quantity, "Add to cart" / "Compare" / heart, the specifications
// table and "You may also like" (other products of the same category). Adding to the cart
// shows the "Added to cart" toast.
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import api from '../api'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useToast } from '../context/ToastContext'
import Breadcrumbs from '../components/Breadcrumbs'
import CompareButton from '../components/CompareButton'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import FavoriteButton from '../components/FavoriteButton'
import LoadingSkeleton from '../components/LoadingSkeleton'
import PageContainer from '../components/PageContainer'
import ProductCard from '../components/ProductCard'
import ProductImage from '../components/ProductImage'
import { Badge } from '../components/ui/Badge'
import Button from '../components/ui/Button'
import GlassSurface from '../components/ui/GlassSurface'
import Skeleton from '../components/ui/Skeleton'
import { IconMinus, IconPackage, IconPlus } from '../components/ui/icons'
import { getErrorKey } from '../utils/apiErrors'
import { rememberProducts } from '../utils/productCache'
import { isLanguageReload, makeRequestKey } from '../utils/requestKey'
import { formatDp } from '../utils/format'
import { collectSpecCodes, specLabel, specValue } from '../utils/specs'

const MIN_QUANTITY = 1
const MAX_QUANTITY = 99
// Cards in "You may also like"
const SIMILAR_LIMIT = 5
const SIMILAR_GRID = 'grid-cols-1 min-[300px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-6'

function clampQuantity(value) {
  const number = Math.round(Number(value))
  if (Number.isNaN(number)) return MIN_QUANTITY
  return Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, number))
}

// Placeholder that repeats the product layout
function ProductSkeleton() {
  const { t } = useTranslation()
  return (
    <div role="status">
      <span className="sr-only">{t('common.loading')}</span>
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-12" aria-hidden="true">
        <Skeleton className="aspect-square w-full rounded-3xl" />
        <div className="flex flex-col gap-4">
          <Skeleton className="h-6 w-24 rounded-full" />
          <Skeleton className="h-10 w-3/4 rounded-lg" />
          <Skeleton className="h-8 w-1/3 rounded-lg" />
          <Skeleton className="h-20 w-full rounded-lg" />
          <Skeleton className="mt-2 h-[50px] w-48 rounded-full" />
        </div>
      </div>
    </div>
  )
}

// Other products of the same category (public catalog request); hidden on error or if none
function SimilarProducts({ product }) {
  const { t, i18n } = useTranslation()
  const requestKey = makeRequestKey([product.id, product.category_slug], i18n.language)
  const [result, setResult] = useState({ key: null, items: [] })

  useEffect(() => {
    if (!product.category_slug) return
    const controller = new AbortController()
    let cancelled = false
    const [productId, category] = JSON.parse(requestKey)
    api
      .get('/api/products', {
        params: { category, page: 1, page_size: SIMILAR_LIMIT + 1, sort: 'title_asc' },
        signal: controller.signal,
      })
      .then((response) => {
        if (cancelled) return
        rememberProducts(response.data.items, JSON.parse(requestKey).at(-1))
        const items = response.data.items.filter((item) => item.id !== productId).slice(0, SIMILAR_LIMIT)
        setResult({ key: requestKey, items })
      })
      .catch(() => {
        if (!cancelled) setResult({ key: requestKey, items: [] })
      })
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [requestKey, product.category_slug])

  const isLoading = result.key !== requestKey && !isLanguageReload(result.key, requestKey)
  if (!product.category_slug || (!isLoading && result.items.length === 0)) return null

  return (
    <section className="mt-16 flex flex-col gap-6" aria-labelledby="similar-title">
      <h2 id="similar-title" className="text-h3">
        {t('product.alsoLike')}
      </h2>
      {isLoading ? (
        <LoadingSkeleton variant="cards" count={SIMILAR_LIMIT} gridClassName={SIMILAR_GRID} />
      ) : (
        <div className={`grid ${SIMILAR_GRID}`}>
          {result.items.map((item) => (
            <ProductCard key={item.id} product={item} headingLevel="h3" />
          ))}
        </div>
      )}
    </section>
  )
}

function ProductPage() {
  const { t, i18n } = useTranslation()
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { user, isLoading: isAuthLoading } = useAuth()
  const { addToCart } = useCart()
  const [quantity, setQuantity] = useState('1')
  const [attempt, setAttempt] = useState(0)
  // Last server answer together with the key of the request it belongs to (error is a translation key)
  const [result, setResult] = useState({ key: null, product: null, notFound: false, error: null })

  // The language is part of the key: title, description and category come localized
  const requestKey = makeRequestKey([id, attempt], i18n.language)
  // After a language switch the product stays on screen until the new texts arrive
  const isLoading = result.key !== requestKey && !isLanguageReload(result.key, requestKey)

  useEffect(() => {
    // The flag drops the answer if the user has already opened another product
    let cancelled = false
    const [productId] = JSON.parse(requestKey)

    api
      .get(`/api/products/${productId}`)
      .then((response) => {
        if (cancelled) return
        rememberProducts([response.data], JSON.parse(requestKey).at(-1))
        setResult({ key: requestKey, product: response.data, notFound: false, error: null })
      })
      .catch((error) => {
        if (cancelled) return
        // 404: no such product; 422: the id in the URL is not a valid UUID
        const status = error.response?.status
        const notFound = status === 404 || status === 422
        setResult({
          key: requestKey,
          product: null,
          notFound,
          error: notFound ? null : getErrorKey(error, 'product.loadError'),
        })
      })

    return () => {
      cancelled = true
    }
  }, [requestKey])

  if (isLoading) {
    return (
      <PageContainer>
        <ProductSkeleton />
      </PageContainer>
    )
  }

  if (result.notFound) {
    return (
      <PageContainer>
        <EmptyState
          icon={<IconPackage />}
          headingLevel="h1"
          title={t('product.notFound')}
          text={t('product.notFoundText')}
          actionLabel={t('common.goToShop')}
          actionTo="/shop"
        />
      </PageContainer>
    )
  }

  if (result.error) {
    return (
      <PageContainer>
        <ErrorState message={t(result.error)} onRetry={() => setAttempt((value) => value + 1)} />
      </PageContainer>
    )
  }

  const product = result.product
  const count = clampQuantity(quantity)
  const specCodes = collectSpecCodes([product])
  const soldOut = product.in_stock === false

  function handleQuantityChange(event) {
    setQuantity(event.target.value.replace(/\D/g, '').slice(0, 2))
  }

  function handleAdd() {
    if (!user) {
      navigate('/login')
      return
    }
    // addToCart adds one item per call, so we call it `count` times
    for (let i = 0; i < count; i += 1) {
      addToCart(product)
    }
    toast.success(t('product.addedToCart'))
  }

  const breadcrumbs = [
    { label: t('header.home'), to: '/' },
    { label: t('shop.title'), to: '/shop' },
    ...(product.category
      ? [{ label: product.category, to: `/shop?category=${encodeURIComponent(product.category_slug ?? '')}` }]
      : []),
    { label: product.title },
  ]

  return (
    <PageContainer>
      <Breadcrumbs items={breadcrumbs} />

      <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-12 sm:mt-[18px]">
        <ProductImage url={product.image_url} title={product.title} categorySlug={product.category_slug} className="rounded-3xl" iconSize="35%" priority />

        <div className="flex min-w-0 flex-col items-start gap-4">
          {product.category && <Badge>{product.category}</Badge>}
          <div className="flex flex-col gap-1">
            <h1 className="text-h1 break-words">{product.title}</h1>
            {product.seller && (
              <p className="text-body-s text-secondary break-words">{t('product.soldBy', { seller: product.seller })}</p>
            )}
          </div>
          <p className="text-h2 text-accent">{formatDp(product.price)}</p>
          {product.description && <p className="max-w-prose text-body-l text-secondary">{product.description}</p>}

          <div className="mt-2 flex flex-col gap-2">
            <label htmlFor="product-quantity" className="field-label">
              {t('product.quantity')}
            </label>
            <div className="stepper">
              <button
                type="button"
                aria-label={t('product.decrease')}
                onClick={() => setQuantity(String(clampQuantity(count - 1)))}
                disabled={count <= MIN_QUANTITY}
              >
                <IconMinus />
              </button>
              <input
                id="product-quantity"
                type="text"
                inputMode="numeric"
                value={quantity}
                onChange={handleQuantityChange}
                onBlur={() => setQuantity(String(count))}
              />
              <button
                type="button"
                aria-label={t('product.increase')}
                onClick={() => setQuantity(String(clampQuantity(count + 1)))}
                disabled={count >= MAX_QUANTITY}
              >
                <IconPlus />
              </button>
            </div>
          </div>

          <div className="mt-2 flex w-full flex-wrap items-start gap-3 sm:gap-4">
            <Button onClick={handleAdd} disabled={isAuthLoading || soldOut} className="w-full sm:w-auto">
              {soldOut ? t('product.soldOut') : t('common.addToCart')}
            </Button>
            <CompareButton productId={product.id} variant="page" className="min-w-0 flex-1 sm:flex-none [&>button]:w-full" />
            <FavoriteButton productId={product.id} variant="large" />
          </div>
        </div>
      </div>

      {specCodes.length > 0 && (
        <section className="mt-16 max-w-2xl" aria-labelledby="specs-title">
          <h2 id="specs-title" className="text-h3 mb-6">
            {t('product.specifications')}
          </h2>
          <GlassSurface className="px-6 py-2">
            <table className="w-full table-fixed text-left text-body-s">
              <tbody className="data-rows">
                {specCodes.map((code) => (
                  <tr key={code} className="align-top">
                    <th scope="row" className="py-3.5 pr-4 font-normal text-secondary break-words">
                      {specLabel(code, t)}
                    </th>
                    <td className="py-3.5 text-right font-semibold break-words">{specValue(product, code)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </GlassSurface>
        </section>
      )}

      <SimilarProducts product={product} />
    </PageContainer>
  )
}

export default ProductPage
