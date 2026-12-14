// Product card (DESIGN.md, "Картка товару"; states on sheet 56): photo under the glass edge,
// the name with an ellipsis (one line with the compare / heart icons to its right from `sm` up, as
// in the design; below 640 px two full-width lines, the icons next to the category), the category,
// the price (Price/M, accent) and the S "Add" button.
// The name is the only link to the product page; its click area is stretched over the whole
// card (.product-card-link::before), so the card shows hover, pressed and keyboard focus, while
// the icons and "Add" stay separate controls above it.
// `note`: optional caption under the category (e.g. why the product is recommended).
// Sold out (product.in_stock === false, if the API ever sends it): faded photo, badge, no "Add".
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import CompareButton from './CompareButton'
import FavoriteButton from './FavoriteButton'
import ProductImage from './ProductImage'
import { Badge } from './ui/Badge'
import Button from './ui/Button'
import { formatDp } from '../utils/format'

function ProductCard({ product, note, headingLevel = 'h2' }) {
  const { t } = useTranslation()
  const { addToCart } = useCart()
  const { user, isLoading } = useAuth()
  const navigate = useNavigate()
  const [isAdded, setIsAdded] = useState(false)
  const Heading = headingLevel
  const soldOut = product.in_stock === false
  const price = formatDp(product.price)

  // Restore the button text 1.5 s after a click
  useEffect(() => {
    if (!isAdded) return
    const timer = setTimeout(() => setIsAdded(false), 1500)
    return () => clearTimeout(timer)
  }, [isAdded])

  function handleAdd() {
    // A guest has no cart: send them to log in
    if (!user) {
      navigate('/login')
      return
    }
    addToCart(product)
    setIsAdded(true)
  }

  return (
    <article className={`product-card glass ${soldOut ? 'is-sold-out' : ''}`}>
      <div className="relative">
        <ProductImage url={product.image_url} categorySlug={product.category_slug} />
        {soldOut && (
          <Badge variant="accent" className="absolute left-2 top-2">
            {t('product.soldOut')}
          </Badge>
        )}
      </div>

      {/* Phones: the name takes the full width (two lines) and the icons sit on the category row.
          From `sm` up: one-line name, icons to the right of the name and the category. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-0.5 sm:items-start">
        <Heading className="col-span-2 line-clamp-2 wrap-break-word text-body-m font-bold sm:col-span-1 sm:block sm:truncate">
          <Link to={`/product/${product.id}`} title={product.title} className="product-card-link">
            {product.title}
          </Link>
        </Heading>
        <p className="truncate text-caption text-secondary sm:col-start-1">{product.category}</p>
        <div className="flex shrink-0 gap-0.5 sm:col-start-2 sm:row-span-2 sm:row-start-1">
          <CompareButton productId={product.id} className="z-[2] shrink-0" />
          <FavoriteButton productId={product.id} variant="inline" className="relative z-[2] shrink-0" />
        </div>
      </div>

      {note && <p className="-mt-1 text-micro text-secondary">{note}</p>}

      {/* One row in every card; in very narrow cards (phones) the button goes under the price in
          all of them (.product-card-buy). The length of the price limits its font size. */}
      <div className="product-card-buy" style={{ '--price-length': price.length }}>
        <span className="text-price text-accent">{price}</span>
        <Button
          size="s"
          onClick={handleAdd}
          disabled={isLoading || soldOut}
          aria-label={isAdded ? t('common.added') : t('product.addNamed', { title: product.title })}
          className="z-[2]"
        >
          {isAdded ? t('common.added') : t('product.add')}
        </Button>
      </div>
    </article>
  )
}

export default ProductCard
