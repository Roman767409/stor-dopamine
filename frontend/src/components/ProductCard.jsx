// Product card (DESIGN.md, "Картка товару"; states on sheet 56): photo under the glass edge,
// the name in one line with an ellipsis and the compare / heart icons to its right, the category,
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

      <div className="flex items-start gap-0.5">
        <div className="min-w-0 flex-1">
          <Heading className="truncate text-body-m font-bold">
            <Link to={`/product/${product.id}`} title={product.title} className="product-card-link">
              {product.title}
            </Link>
          </Heading>
          <p className="truncate text-caption text-secondary">{product.category}</p>
        </div>
        <CompareButton productId={product.id} className="z-[2] shrink-0" />
        <FavoriteButton productId={product.id} variant="inline" className="relative z-[2] shrink-0" />
      </div>

      {note && <p className="-mt-1 text-micro text-secondary">{note}</p>}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-2">
        <span className="text-price text-accent whitespace-nowrap">{formatDp(product.price)}</span>
        <Button
          size="s"
          onClick={handleAdd}
          disabled={isLoading || soldOut}
          aria-label={isAdded ? t('common.added') : t('product.addNamed', { title: product.title })}
          className="z-[2] ml-auto px-5"
        >
          {isAdded ? t('common.added') : t('product.add')}
        </Button>
      </div>
    </article>
  )
}

export default ProductCard
