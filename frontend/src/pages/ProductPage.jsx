// Product screen: big image placeholder, details, quantity picker and "Add to cart"
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import api from '../api'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import CompareButton from '../components/CompareButton'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import FavoriteButton from '../components/FavoriteButton'
import PageContainer from '../components/PageContainer'
import { getErrorKey } from '../utils/apiErrors'
import { isLanguageReload, makeRequestKey } from '../utils/requestKey'
import { formatDp } from '../utils/format'
import { collectSpecCodes, specLabel, specValue } from '../utils/specs'
import { btnPrimary, focusRing } from '../utils/styles'

const MIN_QUANTITY = 1
const MAX_QUANTITY = 99

function clampQuantity(value) {
  const number = Math.round(Number(value))
  if (Number.isNaN(number)) return MIN_QUANTITY
  return Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, number))
}

// Gray pulsing placeholder that repeats the product layout
function ProductSkeleton() {
  const { t } = useTranslation()
  return (
    <div role="status">
      <span className="sr-only">{t('common.loading')}</span>
      <div
        className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12 animate-pulse"
        aria-hidden="true"
      >
        <div className="bg-gray-200 rounded-xl aspect-square w-full" />
        <div className="flex flex-col gap-4">
          <div className="bg-gray-200 rounded h-4 w-1/4" />
          <div className="bg-gray-200 rounded h-9 w-3/4" />
          <div className="bg-gray-200 rounded h-8 w-1/3" />
          <div className="bg-gray-200 rounded h-20 w-full" />
          <div className="bg-gray-200 rounded-full h-10 w-40 mt-2" />
        </div>
      </div>
    </div>
  )
}

function ProductPage() {
  const { t, i18n } = useTranslation()
  const { id } = useParams()
  const navigate = useNavigate()
  const { user, isLoading: isAuthLoading } = useAuth()
  const { addToCart } = useCart()
  const [quantity, setQuantity] = useState('1')
  const [isAdded, setIsAdded] = useState(false)
  const [attempt, setAttempt] = useState(0)
  // Last server answer together with the key of the request it belongs to (error is a translation key)
  const [result, setResult] = useState({ key: null, product: null, notFound: false, error: null })

  // The language is part of the key: title, description and category come localized
  const requestKey = makeRequestKey([id, attempt], i18n.language)
  // After a language switch the product stays on screen until the new texts arrive
  const isLoading = result.key !== requestKey && !isLanguageReload(result.key, requestKey)

  useEffect(() => {
    if (!isAdded) return
    const timer = setTimeout(() => setIsAdded(false), 1500)
    return () => clearTimeout(timer)
  }, [isAdded])

  useEffect(() => {
    // The flag drops the answer if the user has already opened another product
    let cancelled = false
    const [productId] = JSON.parse(requestKey)

    api
      .get(`/api/products/${productId}`)
      .then((response) => {
        if (cancelled) return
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
          title={t('product.notFound')}
          text={t('product.notFoundText')}
          actionLabel={t('common.goToShop')}
          onAction={() => navigate('/shop')}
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
    setIsAdded(true)
  }

  const stepButtonClass = `w-10 h-10 shrink-0 rounded-full bg-gray-200 hover:bg-gray-300 text-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-gray-200 ${focusRing}`

  return (
    <PageContainer>
      <Link to="/shop" className={`text-sm text-gray-600 hover:underline rounded ${focusRing}`}>
        {t('product.backToShop')}
      </Link>

      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12">
        <div
          className="bg-gray-200 rounded-xl aspect-square w-full"
          role="img"
          aria-label={product.title}
        />

        <div className="flex flex-col gap-4">
          <p className="text-sm text-gray-600">{product.category}</p>
          <div className="flex items-start justify-between gap-4">
            <h1 className="text-3xl font-bold break-words min-w-0">{product.title}</h1>
            <FavoriteButton productId={product.id} variant="plain" className="mt-0.5" />
          </div>
          {product.seller && (
            <p className="-mt-2 text-sm text-gray-600 break-words">
              {t('product.soldBy', { seller: product.seller })}
            </p>
          )}
          <p className="text-2xl font-bold">{formatDp(product.price)}</p>
          <p className="text-gray-600">{product.description}</p>

          <div className="flex flex-col gap-2 mt-2">
            <label htmlFor="product-quantity" className="text-xs text-gray-700">
              {t('product.quantity')}
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={t('product.decrease')}
                onClick={() => setQuantity(String(clampQuantity(count - 1)))}
                disabled={count <= MIN_QUANTITY}
                className={stepButtonClass}
              >
                −
              </button>
              <input
                id="product-quantity"
                type="text"
                inputMode="numeric"
                value={quantity}
                onChange={handleQuantityChange}
                onBlur={() => setQuantity(String(count))}
                className="w-16 border border-gray-300 rounded-lg px-2 py-2 text-center outline-none focus:border-gray-900"
              />
              <button
                type="button"
                aria-label={t('product.increase')}
                onClick={() => setQuantity(String(clampQuantity(count + 1)))}
                disabled={count >= MAX_QUANTITY}
                className={stepButtonClass}
              >
                +
              </button>
            </div>
          </div>

          <div className="mt-2 flex flex-col sm:flex-row sm:flex-wrap sm:items-start gap-2">
            <button
              type="button"
              onClick={handleAdd}
              disabled={isAuthLoading}
              className={`w-full sm:w-auto ${btnPrimary}`}
            >
              {t('common.addToCart')}
            </button>
            <CompareButton productId={product.id} variant="page" />
          </div>
          <p role="status" className="text-sm font-medium text-green-700 min-h-5">
            {isAdded ? t('product.addedToCart') : ''}
          </p>
        </div>
      </div>

      {specCodes.length > 0 && (
        <section className="mt-10 max-w-2xl">
          <h2 className="text-xl font-bold mb-4">{t('product.specifications')}</h2>
          <table className="w-full table-fixed text-sm text-left">
            <tbody>
              {specCodes.map((code) => (
                <tr key={code} className="border-b border-gray-200 align-top">
                  <th scope="row" className="py-3 pr-4 font-medium text-gray-600 break-words">
                    {specLabel(code, t)}
                  </th>
                  <td className="py-3 break-words">{specValue(product, code)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </PageContainer>
  )
}

export default ProductPage
