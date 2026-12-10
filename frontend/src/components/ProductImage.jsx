// Product photo (DESIGN.md, section 5): radius 16, under the glass edge. Without a usable
// photo (no http(s) URL, or the image fails to load) a soft accent tile with the line icon of
// the product's category stands in. Decorative: the product name is always next to it.
//
// Loading: the box has a fixed square shape (aspect-ratio 1 in .product-image) and the <img>
// declares its size, so nothing moves when the photo arrives. Photos load lazily (only near the
// screen) and decode off the main thread; `priority` is for the main photo of a page (the
// product page): it loads at once with a high fetch priority.
import { useState } from 'react'
import { CategoryIcon } from './ui/icons'

// Intrinsic size given to the browser (square photos); CSS scales the image to the box
const PHOTO_SIZE = 600

function ProductImage({ url, categorySlug, className = '', iconSize = '40%', priority = false }) {
  const [brokenUrl, setBrokenUrl] = useState(null)
  const hasImage = /^https?:\/\//.test(url ?? '') && brokenUrl !== url

  return (
    <div className={`product-image ${className}`} aria-hidden="true">
      {hasImage ? (
        <img
          src={url}
          alt=""
          width={PHOTO_SIZE}
          height={PHOTO_SIZE}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          className="h-full w-full object-cover"
          onError={() => setBrokenUrl(url)}
        />
      ) : (
        <CategoryIcon slug={categorySlug} className="text-accent opacity-80" style={{ width: iconSize, height: iconSize }} strokeWidth="1.2" />
      )}
    </div>
  )
}

export default ProductImage
