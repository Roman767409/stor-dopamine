// Heart toggle for favorites: outlined when the product is not saved, filled (accent) when it is.
// Variants: "inline" (28px, next to the name on a product card), "overlay" (36px glass circle
// over an image), "plain" (36px glass circle), "large" (50px circle, in a row of M buttons).
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useFavorites } from '../context/FavoritesContext'

function HeartIcon({ filled }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 20s-7.5-4.6-8.9-9.4C2.2 7.4 4.3 4.5 7.4 4.5c2 0 3.6 1.1 4.6 2.7 1-1.6 2.6-2.7 4.6-2.7 3.1 0 5.2 2.9 4.3 6.1C19.5 15.4 12 20 12 20z" />
    </svg>
  )
}

const VARIANTS = {
  inline: 'icon-ghost',
  overlay: 'icon-btn glass-overlay',
  plain: 'icon-btn',
  large: 'icon-btn icon-btn-l',
}

function FavoriteButton({ productId, variant = 'overlay', className = '' }) {
  const { t } = useTranslation()
  const { user, isLoading } = useAuth()
  const { isFavorite, toggleFavorite } = useFavorites()
  const navigate = useNavigate()
  const active = isFavorite(productId)
  const label = active ? t('favorites.remove') : t('favorites.add')

  function handleClick() {
    // A guest has no favorites list: send them to log in, the same as "Add to cart"
    if (!user) {
      navigate('/login')
      return
    }
    toggleFavorite(productId)
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isLoading}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={`${VARIANTS[variant] ?? VARIANTS.overlay} favorite-toggle ${active ? 'is-on' : ''} ${className}`}
    >
      <HeartIcon filled={active} />
    </button>
  )
}

export default FavoriteButton
