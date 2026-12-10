// Notice shown when the free-hosted backend takes long to answer the first request
import { useTranslation } from 'react-i18next'
import Spinner from './ui/Spinner'

function ServerWakingBanner() {
  const { t } = useTranslation()
  return (
    <div
      role="status"
      className="glass mb-6 flex items-center gap-3 rounded-2xl px-4 py-3 text-body-s"
    >
      <Spinner size={20} decorative />
      <p>{t('common.serverWaking')}</p>
    </div>
  )
}

export default ServerWakingBanner
