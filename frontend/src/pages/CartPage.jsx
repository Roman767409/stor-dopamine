// Cart (screenshot 12): the items in a glass card (photo, name, seller, price, quantity
// stepper, Remove) and the Summary card with the total, the balance and Checkout.
// Guests and an empty cart get the centered empty state.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import EmptyState from '../components/EmptyState'
import PageContainer from '../components/PageContainer'
import ProductImage from '../components/ProductImage'
import Button from '../components/ui/Button'
import GlassSurface from '../components/ui/GlassSurface'
import { IconCart, IconMinus, IconPlus } from '../components/ui/icons'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { formatDp, formatNumber } from '../utils/format'

const MIN_QUANTITY = 1
const MAX_QUANTITY = 99

function CartItem({ item }) {
  const { t } = useTranslation()
  const { removeFromCart, setQuantity } = useCart()
  // Text in the field while the user types (may be empty for a moment)
  const [draft, setDraft] = useState(String(item.quantity))

  function handleChange(event) {
    const value = event.target.value
    setDraft(value)
    const number = Number(value)
    if (value !== '' && number >= MIN_QUANTITY && number <= MAX_QUANTITY) {
      setQuantity(item.id, number)
    }
  }

  // When the field loses focus, show the real quantity from the cart
  function handleBlur() {
    const number = Number(draft)
    if (draft !== '' && !Number.isNaN(number)) {
      setQuantity(item.id, number)
      setDraft(String(Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, Math.round(number)))))
    } else {
      setDraft(String(item.quantity))
    }
  }

  // The − and + buttons
  function step(delta) {
    const next = Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, item.quantity + delta))
    setQuantity(item.id, next)
    setDraft(String(next))
  }

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4 sm:flex-nowrap">
      <ProductImage url={item.image_url} title={item.title} categorySlug={item.category_slug} className="w-16 shrink-0 sm:w-20" />

      <div className="min-w-40 flex-1">
        <h2 className="line-clamp-2 wrap-break-word text-body-m font-bold">
          <Link
            to={`/product/${item.id}`}
            title={item.title}
            className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {item.title}
          </Link>
        </h2>
        {item.seller && <p className="truncate text-caption text-secondary">{t('product.soldBy', { seller: item.seller })}</p>}
        <p className="mt-1 text-price text-accent">{formatDp(item.price)}</p>
      </div>

      <div className="ml-auto flex items-center gap-3 sm:ml-0 sm:gap-6">
        <div className="stepper">
          <button
            type="button"
            aria-label={t('product.decrease')}
            onClick={() => step(-1)}
            disabled={item.quantity <= MIN_QUANTITY}
          >
            <IconMinus />
          </button>
          <input
            type="number"
            min={MIN_QUANTITY}
            max={MAX_QUANTITY}
            value={draft}
            onChange={handleChange}
            onBlur={handleBlur}
            aria-label={t('cart.quantityOf', { title: item.title })}
          />
          <button
            type="button"
            aria-label={t('product.increase')}
            onClick={() => step(1)}
            disabled={item.quantity >= MAX_QUANTITY}
          >
            <IconPlus />
          </button>
        </div>

        <button
          type="button"
          onClick={() => removeFromCart(item.id)}
          aria-label={`${t('cart.remove')}: ${item.title}`}
          className="rounded-sm text-label-m font-semibold text-secondary hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {t('cart.remove')}
        </button>
      </div>
    </li>
  )
}

// One line of the summary: label on the left, value on the right
function SummaryRow({ label, children, strong = false }) {
  return (
    <div
      className={`flex items-baseline justify-between gap-4 py-2 ${
        strong ? 'mt-2 border-t border-input/35 pt-4' : ''
      }`}
    >
      <dt className={strong ? 'text-body-m font-bold' : 'text-body-s text-secondary'}>{label}</dt>
      <dd className={strong ? 'text-h3 text-accent whitespace-nowrap' : 'text-body-s font-semibold whitespace-nowrap'}>
        {children}
      </dd>
    </div>
  )
}

function CartPage() {
  const { t } = useTranslation()
  const { items, totalItems, totalPrice } = useCart()
  const { user, isLoading } = useAuth()
  const navigate = useNavigate()

  // While the session is checked it is not known yet whether this is a guest or a user
  if (isLoading) {
    return <PageContainer title={t('cart.title')} />
  }

  if (!user) {
    return (
      <PageContainer>
        <EmptyState
          icon={<IconCart />}
          headingLevel="h1"
          title={t('cart.title')}
          text={t('cart.loginPrompt')}
          actionLabel={t('common.logIn')}
          actionTo="/login"
        />
      </PageContainer>
    )
  }

  if (items.length === 0) {
    return (
      <PageContainer>
        <EmptyState
          icon={<IconCart />}
          headingLevel="h1"
          title={t('cart.empty')}
          text={t('cart.emptyText')}
          actionLabel={t('common.goToShop')}
          actionTo="/shop"
        />
      </PageContainer>
    )
  }

  const notEnoughDp = user !== null && totalPrice > user.virtual_balance
  const checkoutDisabled = isLoading || !user || items.length === 0 || notEnoughDp

  return (
    <PageContainer title={t('cart.title')} subtitle={t('common.itemsCount', { count: totalItems })}>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <GlassSurface className="px-4 py-2 sm:px-6">
          <ul className="data-rows">
            {items.map((item) => (
              <CartItem key={item.id} item={item} />
            ))}
          </ul>
        </GlassSurface>

        <GlassSurface as="section" aria-labelledby="cart-summary-title" className="flex flex-col gap-2 p-6 lg:sticky lg:top-4">
          <h2 id="cart-summary-title" className="text-h4">
            {t('cart.summary')}
          </h2>
          <dl className="flex flex-col">
            <SummaryRow label={t('cart.items')}>{formatNumber(totalItems)}</SummaryRow>
            <SummaryRow label={t('cart.subtotal')}>{formatDp(totalPrice)}</SummaryRow>
            <SummaryRow label={t('cart.delivery')}>{t('cart.free')}</SummaryRow>
            <SummaryRow label={t('common.total')} strong>
              {formatDp(totalPrice)}
            </SummaryRow>
            <SummaryRow label={t('common.yourBalance')}>{formatDp(user.virtual_balance)}</SummaryRow>
          </dl>

          {notEnoughDp && <p className="field-error">{t('common.notEnoughDp')}</p>}

          <Button onClick={() => navigate('/checkout')} disabled={checkoutDisabled} className="mt-3 w-full">
            {t('cart.checkout')}
          </Button>
        </GlassSurface>
      </div>
    </PageContainer>
  )
}

export default CartPage
