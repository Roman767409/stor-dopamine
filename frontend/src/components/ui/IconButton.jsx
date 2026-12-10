// Round glass icon button, 36px with a 20px icon (header icons, card actions).
// `label` is the accessible name (required: the button has no text).
// Active look: `pressed` (toggle, aria-pressed), `current` (true or "page": link to the
// current page; "true": the current page is inside this link's section, e.g. the cart icon
// on checkout) or `active` (visual only). `children` can add a counter badge.
function IconButton({
  as: Component = 'button',
  label,
  icon,
  pressed,
  current = false,
  active = false,
  type,
  className = '',
  children,
  ...props
}) {
  const isButton = Component === 'button'
  const classes = ['icon-btn', active ? 'is-active' : '', className]

  return (
    <Component
      type={isButton ? (type ?? 'button') : type}
      aria-label={label}
      aria-pressed={pressed === undefined ? undefined : pressed}
      aria-current={current === true ? 'page' : current || undefined}
      className={classes.filter(Boolean).join(' ')}
      {...props}
    >
      {icon}
      {children}
    </Component>
  )
}

export default IconButton
