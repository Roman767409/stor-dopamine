// Product card (DESIGN.md, "Картка товару"; states on sheet 56): photo under the glass edge,
// with the compare / heart buttons in its top right corner, the full-width name, the category, the
// price (Price/M, accent) and the S "Add" button.
// The name takes two lines, three in very narrow cards (phones), then an ellipsis; the same room
// is kept for a short name, so the rows of all cards line up. The full name is in its title.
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
        <ProductImage url={product.image_url} title={product.title} categorySlug={product.category_slug} />
        {soldOut && (
          <Badge variant="accent" className="absolute bottom-2 left-2">
            {t('product.soldOut')}
          </Badge>
        )}
      </div>

      <div>
        <Heading className="line-clamp-2 min-h-[2lh] wrap-break-word text-body-m font-bold @max-[180px]:line-clamp-3 @max-[180px]:min-h-[3lh]">
          <Link to={`/product/${product.id}`} title={product.title} className="product-card-link">
            {product.title}
          </Link>
        </Heading>
        <p className="truncate text-caption text-secondary">{product.category}</p>
      </div>

      {/* Over the photo, 8px from its corner (the card padding is 12px). On phones the photo is
          small, so the buttons (32px there, .icon-btn-photo) form a row along its top edge, 4px
          from the corner, and leave the middle free. After the name in the code, so the keyboard
          and screen readers reach the product before its buttons. */}
      <div className="absolute right-5 top-5 z-[2] flex flex-col gap-1.5 max-sm:right-4 max-sm:top-4 max-sm:flex-row max-sm:gap-1">
        <CompareButton productId={product.id} />
        <FavoriteButton productId={product.id} />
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
