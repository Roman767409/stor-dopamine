// Error block: an alert icon in a glass circle, the message (state/error) and "Try again"
import { useTranslation } from 'react-i18next'
import Button from './ui/Button'
import { IconAlert } from './ui/icons'

function ErrorState({ message, onRetry }) {
  const { t } = useTranslation()
  return (
    <div role="alert" className="flex flex-col items-center gap-4 py-16 text-center">
      <div className="empty-icon glass text-error" aria-hidden="true">
        <IconAlert />
      </div>
      <p className="max-w-sm text-body-m font-semibold text-error">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="s" onClick={onRetry}>
          {t('common.tryAgain')}
        </Button>
      )}
    </div>
  )
}

export default ErrorState
