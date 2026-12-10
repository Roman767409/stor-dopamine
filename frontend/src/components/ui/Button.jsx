// Design button (DESIGN.md, "Кнопки"): accent ("jelly") or secondary (glass); sizes
// s 38px (tables, menus, card "Add"), m 50px (default), l 52px full width (log in / sign up only).
// `as` renders another element, e.g. as={Link} to="/shop".
// `loading` shows a spinner and ignores clicks, but keeps the button focusable (aria-disabled)
// so keyboard focus is not lost; aria-busy tells screen readers it is working.
import Spinner from './Spinner'

const VARIANTS = { accent: 'btn-accent', secondary: 'btn-secondary' }
const SIZES = { s: 'btn-s', m: 'btn-m', l: 'btn-l' }

function Button({
  as: Component = 'button',
  variant = 'accent',
  size = 'm',
  loading = false,
  disabled = false,
  icon = null,
  type,
  className = '',
  onClick,
  children,
  ...props
}) {
  const isButton = Component === 'button'
  // A link cannot be disabled natively
  const isInert = loading || (!isButton && disabled)

  function handleClick(event) {
    if (isInert) {
      event.preventDefault()
      return
    }
    onClick?.(event)
  }

  const classes = ['btn', VARIANTS[variant] ?? VARIANTS.accent, SIZES[size] ?? SIZES.m, className]

  return (
    <Component
      type={isButton ? (type ?? 'button') : type}
      disabled={isButton && disabled ? true : undefined}
      aria-disabled={isInert ? 'true' : undefined}
      aria-busy={loading ? 'true' : undefined}
      className={classes.filter(Boolean).join(' ')}
      onClick={handleClick}
      {...props}
    >
      <span className="btn-label">
        {loading ? <Spinner size={size === 's' ? 16 : 20} decorative /> : icon}
        {children}
      </span>
    </Component>
  )
}

export default Button
