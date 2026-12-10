// "Compare" toggle of a product; a short message appears when the list is full.
// Variants: "card" (28px scales icon next to the name on a product card; the message pops up
// over the card) and "page" (secondary M button with the text, on the product page).
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { MAX_COMPARE, useCompare } from '../context/CompareContext'
import { IconCompare } from './ui/icons'

const LIMIT_MESSAGE_MS = 3000

function CompareButton({ productId, variant = 'card', className = '' }) {
  const { t } = useTranslation()
  const { user, isLoading } = useAuth()
  const { count, isInCompare, toggle } = useCompare()
  const navigate = useNavigate()
  // Number of refused clicks: each new one restarts the timer of the message
  const [refusals, setRefusals] = useState(0)
  const active = isInCompare(productId)

  useEffect(() => {
    if (refusals === 0) return
    const timer = setTimeout(() => setRefusals(0), LIMIT_MESSAGE_MS)
    return () => clearTimeout(timer)
  }, [refusals])

  function handleClick() {
    // A guest has no comparison list: send them to log in, the same as the heart
    if (!user) {
      navigate('/login')
      return
    }
    if (!toggle(productId)) setRefusals((value) => value + 1)
  }

  // The message goes away early when a place in the list becomes free
  const showLimit = refusals > 0 && !active && count >= MAX_COMPARE
  const label = active ? t('compare.inComparison') : t('compare.compare')
  const isCard = variant === 'card'

  return (
    <div className={`relative flex flex-col gap-1.5 ${className}`}>
      <button
        type="button"
        onClick={handleClick}
        disabled={isLoading}
        aria-pressed={active}
        aria-label={isCard ? label : undefined}
        title={isCard ? label : undefined}
        className={isCard ? `icon-ghost compare-toggle ${active ? 'is-on' : ''}` : 'btn btn-secondary btn-m compare-toggle'}
      >
        <IconCompare />
        {!isCard && label}
      </button>
      {showLimit && (
        <p
          role="alert"
          className={
            isCard
              ? 'glass glass-overlay absolute bottom-full right-0 z-20 mb-2 w-52 max-w-[calc(100cqw-1rem)] rounded-xl px-3 py-2 text-caption text-error'
              : 'field-error'
          }
        >
          {t('compare.limit', { count: MAX_COMPARE })}
        </p>
      )}
    </div>
  )
}

export default CompareButton
