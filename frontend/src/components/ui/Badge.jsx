// Pill labels (DESIGN.md: accent/soft badges).
// Badge: `soft` (accent-soft fill, accent text, e.g. "Bestseller"), `accent` (solid accent),
// `neutral`, `success` or `error` (status fills from the tokens); `count` makes it a 24px
// counter for icons.
// Chip: a pill toggle button (filters); `selected` sets aria-pressed. `variant="soft"` (default)
// marks the chosen chip with the soft accent; `variant="jelly"` with the accent ("jelly") pill
// of the selected menu row (period, metric and tab switches).
const BADGE_VARIANTS = {
  soft: 'badge-soft',
  accent: 'badge-accent',
  neutral: 'badge-neutral',
  success: 'badge-success',
  error: 'badge-error',
}
const CHIP_VARIANTS = { soft: '', jelly: 'chip-jelly' }

export function Badge({ variant = 'soft', count = false, className = '', children, ...props }) {
  const classes = ['badge', BADGE_VARIANTS[variant] ?? BADGE_VARIANTS.soft, count ? 'badge-count' : '', className]
  return (
    <span className={classes.filter(Boolean).join(' ')} {...props}>
      {children}
    </span>
  )
}

export function Chip({ selected = false, variant = 'soft', type = 'button', className = '', children, ...props }) {
  const classes = ['chip', CHIP_VARIANTS[variant] ?? '', className]
  return (
    <button type={type} aria-pressed={selected} className={classes.filter(Boolean).join(' ')} {...props}>
      {children}
    </button>
  )
}

export default Badge
