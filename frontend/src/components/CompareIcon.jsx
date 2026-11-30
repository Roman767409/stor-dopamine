// Scales icon of the comparison (header and "Compare" buttons)
function CompareIcon({ className = 'w-5 h-5' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 3v18M8 21h8M5 6h14" />
      <path d="M5 6l-3 8a3 3 0 0 0 6 0L5 6zM19 6l-3 8a3 3 0 0 0 6 0l-3-8z" />
    </svg>
  )
}

export default CompareIcon
