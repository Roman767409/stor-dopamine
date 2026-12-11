// Photos of the designer for category circles, by category slug (backend/seed.py).
// width / height are the real sizes of the files in public/images/categories/ (docs/ASSETS.md),
// so the browser reserves the space before the photo loads. Categories without a photo keep
// their icon (CategoryIcon).
const CATEGORY_IMAGES = {
  clothing: { src: '/images/categories/clothes-sweater.webp', width: 480, height: 453 },
  home: { src: '/images/categories/home-aloe.webp', width: 315, height: 480 },
  accessories: { src: '/images/categories/shoes-heels.webp', width: 480, height: 365 },
}

// { src, width, height } or null
export function getCategoryImage(slug) {
  return CATEGORY_IMAGES[slug] ?? null
}
