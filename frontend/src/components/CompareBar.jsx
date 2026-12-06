// Floating panel with the products chosen for comparison. It leaves the bottom-right corner
// free for the chat button: on phones it ends left of it, on wide screens it is centered.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { MAX_COMPARE, useCompare } from '../context/CompareContext'
import { useLocalizedTitles } from '../hooks/useLocalizedTitles'
import { btnSmall, focusRing } from '../utils/styles'

const MIN_TO_COMPARE = 2
const HINT_ID = 'compare-bar-hint'

function CompareBar() {
  const { t } = useTranslation()
  const { ids, count, clear } = useCompare()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const titleOf = useLocalizedTitles(ids)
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
      <div className="h-52 md:h-32" aria-hidden="true" />

      <section
        aria-label={t('compare.barLabel')}
        className="fixed z-40 bottom-4 left-4 right-20 md:left-1/2 md:right-auto md:-translate-x-1/2 md:max-w-[calc(100vw-11rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain flex flex-col md:flex-row md:items-center gap-3 md:gap-4 bg-white border border-gray-200 rounded-xl shadow-md p-3"
      >
        <ul className="grid grid-cols-2 lg:flex gap-2 min-w-0">
          {ids.map((id) => {
            const title = lastTitles[id] ?? '…'
            return (
              <li key={id} className="min-w-0">
                <Link
                  to={`/product/${id}`}
                  title={title}
                  className={`flex items-center gap-2 rounded-lg text-xs hover:underline ${focusRing}`}
                >
                  <span className="bg-gray-200 rounded-lg w-8 h-8 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 md:w-28 truncate">{title}</span>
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
              className={`bg-gray-900 hover:bg-gray-700 text-white rounded-full px-4 py-2 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-gray-900 ${focusRing}`}
            >
              {t('compare.compare')}
            </button>
            <button type="button" onClick={clear} className={btnSmall}>
              {t('compare.clear')}
            </button>
          </div>
          {!canCompare && (
            <p id={HINT_ID} className="text-xs text-gray-600">
              {t('compare.addOneMore')}
            </p>
          )}
        </div>
      </section>
    </>
  )
}

export default CompareBar
