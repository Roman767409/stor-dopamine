// Glass panel (DESIGN.md, section 5): tint fill + 1.5px gradient edge on top of the content.
// `radius`: lg 16 (photos, menus), xl 24 (cards, panels, default), 2xl 32 (large cards).
// `overlay` puts the page color under the tint, for surfaces that float over other content.
const RADIUS = {
  md: 'rounded-xl',
  lg: 'rounded-2xl',
  xl: 'rounded-3xl',
  '2xl': 'rounded-[32px]',
  pill: 'rounded-full',
}

function GlassSurface({ as: Component = 'div', radius = 'xl', overlay = false, className = '', ...props }) {
  const classes = ['glass', overlay ? 'glass-overlay' : '', RADIUS[radius] ?? RADIUS.xl, className]
  return <Component className={classes.filter(Boolean).join(' ')} {...props} />
}

export default GlassSurface
