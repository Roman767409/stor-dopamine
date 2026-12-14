// The DoFme logo (smiley and word) as a picture: navy on Light and Winter, white on Dark.
// Both variants are in the DOM and CSS shows one of them by data-theme (--brand-logo-* in
// styles/tokens.css), so the right one is there from the first paint. The hidden one is
// display: none, so screen readers get a single "DoFme".
//
// Files: src/assets/brand/logo-navy and logo-white, .svg or .png. To replace them, put the new
// files there under the same names; an SVG wins over a PNG, nothing changes in the code.
// Full-size originals: docs/design/logo/.
const FILES = import.meta.glob('../assets/brand/logo-{navy,white}.{svg,png}', {
  eager: true,
  query: '?url',
  import: 'default',
})

function logoUrl(name) {
  return FILES[`../assets/brand/${name}.svg`] ?? FILES[`../assets/brand/${name}.png`]
}

const NAVY = logoUrl('logo-navy')
const WHITE = logoUrl('logo-white')

// Only the proportions matter: they hold the place until the file loads. The shown height
// comes from `className`, the width follows the file.
const SIZE = { width: 628, height: 160 }

function BrandLogo({ className = 'h-8' }) {
  return (
    <>
      <img src={NAVY} {...SIZE} alt="DoFme" className={`brand-logo brand-logo-navy ${className}`} />
      <img src={WHITE} {...SIZE} alt="DoFme" className={`brand-logo brand-logo-white ${className}`} />
    </>
  )
}

export default BrandLogo
