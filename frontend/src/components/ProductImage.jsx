// Product photo (DESIGN.md, section 5): radius 16, under the glass edge. The first photo that
// works is shown: the product's own image_url (http(s), set in the admin panel), then the local
// photo of that product (utils/productPhotos.js). Without one, a soft accent tile with the line
// icon of the product's category stands in (decorative: the product name is always next to it).
//
// Loading: the box has a fixed square shape (aspect-ratio 1 in .product-image) and the <img>
// declares its size, so nothing moves when the photo arrives. The <img> is absolute: in the grid
// flow a portrait photo would grow taller than the box and lose its bottom. Photos load lazily
// (only near the screen) and decode off the main thread; `priority` is for the main photo of a
// page (the product page): it loads at once with a high fetch priority.
import { useState } from 'react'
import { getProductPhoto } from '../utils/productPhotos'
import { CategoryIcon } from './ui/icons'

// Intrinsic size given to the browser (square photos); CSS scales the image to the box
const PHOTO_SIZE = 600

function ProductImage({ url, title, categorySlug, className = '', iconSize = '40%', priority = false }) {
  // Addresses that failed to load
  const [broken, setBroken] = useState([])
  const photos = [/^https?:\/\//.test(url ?? '') ? { src: url } : null, getProductPhoto(title)]
  const photo = photos.find((item) => item && !broken.includes(item.src))

  return (
    <div className={`product-image ${className}`}>
      {photo ? (
        <img
          key={photo.src}
          src={photo.src}
          alt={title ?? ''}
          width={PHOTO_SIZE}
          height={PHOTO_SIZE}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: photo.position }}
          onError={() => setBroken((list) => [...list, photo.src])}
        />
      ) : (
        <CategoryIcon slug={categorySlug} className="text-accent opacity-80" style={{ width: iconSize, height: iconSize }} strokeWidth="1.2" aria-hidden="true" />
      )}
    </div>
  )
}

export default ProductImage
