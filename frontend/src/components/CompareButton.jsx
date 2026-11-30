// "Compare" toggle of a product; a short message appears under it when the list is full
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { MAX_COMPARE, useCompare } from '../context/CompareContext'
import CompareIcon from './CompareIcon'
import { errorClass, focusRing } from '../utils/styles'

const LIMIT_MESSAGE_MS = 3000

// Same colors as the other gray buttons; the pressed one is dark like the current language
const STATE_CLASSES = {
  on: 'bg-gray-900 hover:bg-gray-700 text-white',
  off: 'bg-gray-200 hover:bg-gray-300 disabled:hover:bg-gray-200',
}

// "card" matches "Add to cart" on the card, "page" matches it on the product page.
// Under a card the message is shown in the gap of the grid: if it took up space, the row
// would grow and the buttons of the neighboring cards would jump.
const VARIANTS = {
  card: {
    button: 'px-6 py-2',
    message: 'absolute inset-x-0 top-full mt-1 z-10 bg-white text-xs text-red-600',
  },
  page: { button: 'px-6 py-3 sm:self-start', message: errorClass },
}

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

  return (
    <div className={`relative flex flex-col gap-1 ${className}`}>
      <button
        type="button"
        onClick={handleClick}
        disabled={isLoading}
        aria-pressed={active}
        className={`flex items-center justify-center gap-2 rounded-full text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed ${
          VARIANTS[variant].button
        } ${active ? STATE_CLASSES.on : STATE_CLASSES.off} ${focusRing}`}
      >
        <CompareIcon className="w-4 h-4" />
        {active ? t('compare.inComparison') : t('compare.compare')}
      </button>
      {showLimit && (
        <p role="alert" className={VARIANTS[variant].message}>
          {t('compare.limit', { count: MAX_COMPARE })}
        </p>
      )}
    </div>
  )
}

export default CompareButton
