// Empty state (screenshots 17, 19): an icon in a glass circle, title, explanation and one
// accent action, centered. The action is a link (`actionTo`) or a button (`onAction`).
// `headingLevel` lets a page whose only content is the empty state use it as its h1.
import { Link } from 'react-router-dom'
import Button from './ui/Button'

function EmptyState({ icon = null, title, text, actionLabel, actionTo, onAction, headingLevel = 'h2', className = '' }) {
  const Heading = headingLevel
  return (
    <div className={`flex flex-col items-center gap-3 py-16 text-center sm:py-24 ${className}`}>
      {icon && (
        <div className="empty-icon glass mb-2" aria-hidden="true">
          {icon}
        </div>
      )}
      <Heading className="text-modal">{title}</Heading>
      {text && <p className="max-w-sm text-body-m text-secondary">{text}</p>}
      {actionLabel && actionTo && (
        <Button as={Link} to={actionTo} className="mt-4">
          {actionLabel}
        </Button>
      )}
      {actionLabel && !actionTo && onAction && (
        <Button onClick={onAction} className="mt-4">
          {actionLabel}
        </Button>
      )}
    </div>
  )
}

export default EmptyState
