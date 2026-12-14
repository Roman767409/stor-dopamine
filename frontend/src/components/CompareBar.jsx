// Floating panel with the products chosen for comparison. It leaves the bottom-right corner
// free for the chat button: on phones it ends left of it, on wide screens it is centered.
// It slides down out of the way while the page scrolls down and returns on the way up, on
// keyboard focus, on another page and when the list changes.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { MAX_COMPARE, useCompare } from '../context/CompareContext'
import { useHideOnScroll } from '../hooks/useHideOnScroll'
import { useLocalizedTitles } from '../hooks/useLocalizedTitles'
import { cachedProductAnyLanguage } from '../utils/productCache'
import { btnSmall, focusRing } from '../utils/styles'
import ProductImage from './ProductImage'

const MIN_TO_COMPARE = 2
// Longer lists get narrower titles, so that ten products take two rows on laptops
const MANY_PRODUCTS = 5
const HINT_ID = 'compare-bar-hint'

function CompareBar() {
  const { t } = useTranslation()
  const { ids, count, clear } = useCompare()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const titleOf = useLocalizedTitles(ids)
  const [scrolledAway, show] = useHideOnScroll(`${pathname}:${ids.join()}`)
  // Last loaded titles: shown after a language switch until the new ones arrive
  const [lastTitles, setLastTitles] = useState({})

  const changedTitles = ids
    .map((id) => [id, titleOf(id, null)])
    .filter(([id, title]) => title !== null && lastTitles[id] !== title)
  if (changedTitles.length > 0) {
    setLastTitles({ ...lastTitles, ...Object.fromEntries(changedTitles) })
  }

  if (count === 0 || pathname === '/compare') return null

  const canCompare = count >= MIN_TO_COMPARE

  return (
    <>
      {/* Space at the end of the page, so the fixed panel never hides its last controls */}
      <div className="h-60 md:h-36" aria-hidden="true" />

      <section
        aria-label={t('compare.barLabel')}
        onFocus={show}
        className={`fixed z-40 bottom-4 left-4 right-20 md:inset-x-0 md:mx-auto md:w-fit md:max-w-[calc(100vw-11rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain flex flex-col md:flex-row md:items-center gap-3 md:gap-4 glass glass-overlay rounded-3xl shadow-overlay-m p-3 transition-transform duration-300 ease-out motion-reduce:transition-none ${
          scrolledAway ? 'translate-y-[calc(100%+2rem)]' : ''
        }`}
      >
        {/* Long lists: two rows; where they do not fit, the list scrolls (half of the third row shows) */}
        <ul className="grid grid-cols-2 lg:flex lg:flex-wrap gap-2 min-w-0 max-h-24 overflow-y-auto overscroll-contain">
          {ids.map((id) => {
            const title = lastTitles[id] ?? '…'
            const product = cachedProductAnyLanguage(id)
            return (
              <li key={id} className="min-w-0">
                <Link
                  to={`/product/${id}`}
                  title={title}
                  className={`flex items-center gap-2 rounded-lg text-xs hover:underline ${focusRing}`}
                >
                  {/* Hidden from screen readers: the name right after it is in the same link */}
                  <span className="w-8 shrink-0" aria-hidden="true">
                    <ProductImage
                      url={product?.image_url}
                      title={title}
                      categorySlug={product?.category_slug}
                      className="rounded-lg"
                      iconSize="60%"
                    />
                  </span>
                  <span className={`min-w-0 line-clamp-2 wrap-break-word ${count > MANY_PRODUCTS ? 'md:w-24' : 'md:w-28'}`}>{title}</span>
                </Link>
              </li>
            )
          })}
        </ul>

        <div className="flex flex-col gap-1 md:shrink-0">
          <div className="flex flex-wrap md:flex-nowrap items-center gap-2">
            <span className="text-sm font-medium" aria-live="polite">
              {count}/{MAX_COMPARE}
            </span>
            <button
              type="button"
              onClick={() => navigate('/compare')}
              disabled={!canCompare}
              aria-describedby={canCompare ? undefined : HINT_ID}
              className="btn btn-accent btn-s"
            >
              {t('compare.compare')}
            </button>
            <button type="button" onClick={clear} className={btnSmall}>
              {t('compare.clear')}
            </button>
          </div>
          {!canCompare && (
            <p id={HINT_ID} className="text-micro text-secondary">
              {t('compare.addOneMore')}
            </p>
          )}
        </div>
      </section>
    </>
  )
}

export default CompareBar
