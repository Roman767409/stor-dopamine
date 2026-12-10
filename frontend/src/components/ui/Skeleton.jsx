// Loading placeholder block: neutral/soft with a shimmer (off with prefers-reduced-motion).
// Give it the size and radius of the real content, e.g. className="h-5 w-1/2 rounded-md".
// Hidden from screen readers: the loading state around it announces itself (role="status").
function Skeleton({ as: Component = 'div', className = '', ...props }) {
  return <Component aria-hidden="true" className={`skeleton ${className}`} {...props} />
}

export default Skeleton
