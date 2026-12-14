// Content of a category circle: the designer's photo when the category has one
// (utils/categoryImages.js), otherwise its line icon.
import { getCategoryImage } from '../utils/categoryImages'
import { CategoryIcon } from './ui/icons'

// Hidden until photos exist for all categories
const SHOW_CATEGORY_PHOTOS = false

// name: the localized category name, used as the alt text of the photo
function CategoryVisual({ slug, name }) {
  const image = SHOW_CATEGORY_PHOTOS ? getCategoryImage(slug) : null
  if (!image) return <CategoryIcon slug={slug} />
  return (
    <img
      src={image.src}
      width={image.width}
      height={image.height}
      alt={name}
      loading="lazy"
      decoding="async"
    />
  )
}

export default CategoryVisual
