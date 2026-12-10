// Pill labels (DESIGN.md: accent/soft badges).
// Badge: `soft` (accent-soft fill, accent text, e.g. "Bestseller") or `accent` (solid accent);
// `count` makes it a 24px counter for icons.
// Chip: a pill toggle button (filters); `selected` sets aria-pressed and the soft accent look.
const BADGE_VARIANTS = { soft: 'badge-soft', accent: 'badge-accent' }

export function Badge({ variant = 'soft', count = false, className = '', children, ...props }) {
  const classes = ['badge', BADGE_VARIANTS[variant] ?? BADGE_VARIANTS.soft, count ? 'badge-count' : '', className]
  return (
    <span className={classes.filter(Boolean).join(' ')} {...props}>
      {children}
    </span>
  )
}

export function Chip({ selected = false, type = 'button', className = '', children, ...props }) {
  return (
    <button type={type} aria-pressed={selected} className={`chip ${className}`} {...props}>
      {children}
    </button>
  )
}

export default Badge
