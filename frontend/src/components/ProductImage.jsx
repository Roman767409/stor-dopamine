// Product photo (DESIGN.md, section 5): radius 16, under the glass edge. Without a usable
// photo (no http(s) URL, or the image fails to load) a soft accent tile with the line icon of
// the product's category stands in. Decorative: the product name is always next to it.
import { useState } from 'react'
import { CategoryIcon } from './ui/icons'

function ProductImage({ url, categorySlug, className = '', iconSize = '40%' }) {
  const [brokenUrl, setBrokenUrl] = useState(null)
  const hasImage = /^https?:\/\//.test(url ?? '') && brokenUrl !== url

  return (
    <div className={`product-image ${className}`} aria-hidden="true">
      {hasImage ? (
        <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => setBrokenUrl(url)} />
      ) : (
        <CategoryIcon slug={categorySlug} className="text-accent opacity-80" style={{ width: iconSize, height: iconSize }} strokeWidth="1.2" />
      )}
    </div>
  )
}

export default ProductImage
