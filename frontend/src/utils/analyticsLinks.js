// Where a product name on the analytics page leads

// The shop page of an active product (the public page shows only active ones)
export function productPageHref(productId) {
  return `/product/${productId}`
}

// The admin product list, pre-filtered by the product's title
export function manageProductHref(title) {
  return `/admin?q=${encodeURIComponent(title ?? '')}`
}

// Shop page for an active product, product management for an inactive one
export function productHref(item) {
  return item.is_active ? productPageHref(item.product_id) : manageProductHref(item.title)
}
