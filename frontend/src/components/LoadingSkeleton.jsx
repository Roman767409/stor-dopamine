// Placeholders shown while data is loading: "cards" grid (product card shape: glass card,
// photo, name, category, price and button) or "list" rows. neutral/soft blocks with a shimmer
// (DESIGN.md, "Завантаження"). `gridClassName` lets a section match its own card grid.
import { useTranslation } from 'react-i18next'
import Skeleton from './ui/Skeleton'

const DEFAULT_GRID = 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6'

function LoadingSkeleton({ variant = 'cards', count, gridClassName = DEFAULT_GRID }) {
  const { t } = useTranslation()
  const total = count ?? (variant === 'cards' ? 8 : 4)
  const blocks = Array.from({ length: total }, (_, index) => index)

  return (
    <div role="status">
      <span className="sr-only">{t('common.loading')}</span>
      {variant === 'cards' ? (
        <div className={`grid ${gridClassName}`} aria-hidden="true">
          {blocks.map((index) => (
            <div key={index} className="glass rounded-3xl p-3 flex flex-col gap-2">
              <Skeleton className="rounded-2xl aspect-square w-full" />
              <Skeleton className="rounded-md h-5 w-full mt-1" />
              <Skeleton className="rounded-md h-4 w-2/3" />
              <Skeleton className="rounded-md h-4 w-1/2" />
              <div className="flex items-center justify-between gap-3 mt-2">
                <Skeleton className="rounded-md h-6 w-1/3" />
                <Skeleton className="rounded-full h-[38px] w-20" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col" aria-hidden="true">
          {blocks.map((index) => (
            <div key={index} className="flex items-center gap-4 py-4 border-b border-input/30">
              <Skeleton className="rounded-2xl w-20 h-20 shrink-0" />
              <div className="flex-1 flex flex-col gap-2">
                <Skeleton className="rounded-md h-5 w-1/2" />
                <Skeleton className="rounded-md h-4 w-1/4" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default LoadingSkeleton
