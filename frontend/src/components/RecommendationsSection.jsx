// Home page block with products from GET /api/recommendations (the answer comes from
// useRecommendations in HomePage, shared with the "Popular categories" selection).
// The block hides itself on an error or an empty list.
import { useTranslation } from 'react-i18next'
import { RECOMMENDATIONS_LIMIT as LIMIT } from '../hooks/useRecommendations'
import LoadingSkeleton from './LoadingSkeleton'
import ProductCard from './ProductCard'
import Skeleton from './ui/Skeleton'

// 2 columns on phones, 4 on wide screens; the same grid for the skeleton
const GRID = 'grid-cols-1 min-[300px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6'

// Literal keys, so check:i18n can find them
const REASON_KEYS = {
  popular: 'home.recommendations.reasons.popular',
  new: 'home.recommendations.reasons.new',
  category_purchased: 'home.recommendations.reasons.categoryPurchased',
  category_favorite: 'home.recommendations.reasons.categoryFavorite',
  category_compared: 'home.recommendations.reasons.categoryCompared',
  category_cart: 'home.recommendations.reasons.categoryCart',
}

// recommendations: the result of useRecommendations()
function RecommendationsSection({ recommendations }) {
  const { t } = useTranslation()
  const { data, failed } = recommendations

  // First load: skeleton in the same grid; after an error: nothing
  if (!data) {
    if (failed) return null
    return (
      <section className="flex flex-col gap-8" aria-busy="true">
        <Skeleton className="mx-auto h-9 w-64 max-w-full rounded-lg" />
        <LoadingSkeleton variant="cards" count={LIMIT} gridClassName={GRID} />
      </section>
    )
  }

  if (data.items.length === 0) return null

  const title =
    data.strategy === 'personalized'
      ? t('home.recommendations.personalizedTitle')
      : t('home.recommendations.popularTitle')

  return (
    <section className="flex flex-col gap-8" aria-labelledby="recommendations-title">
      <h2 id="recommendations-title" className="text-h2 text-center">
        {title}
      </h2>
      <div className={`grid ${GRID}`}>
        {data.items.map(({ reason, reason_category: category, ...product }) => {
          const reasonKey = REASON_KEYS[reason]
          return (
            // min-w-0 + wrap-anywhere: long titles wrap instead of widening the page;
            // grid makes the card fill the cell, so the buttons line up at the bottom
            <div key={product.id} className="grid min-w-0 wrap-anywhere">
              <ProductCard
                product={product}
                headingLevel="h3"
                note={reasonKey ? t(reasonKey, { category: category ?? '' }) : null}
              />
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default RecommendationsSection
