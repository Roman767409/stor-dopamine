// Page / section spinner: 40px accent ring (DESIGN.md, "Завантаження").
// Announces "Loading…" to screen readers unless it is `decorative` (e.g. inside a button
// that already says it is busy).
import { useTranslation } from 'react-i18next'

function Spinner({ size = 40, label, decorative = false, className = '' }) {
  const { t } = useTranslation()
  const style = size === 40 ? undefined : { '--size-spinner': `${size}px` }

  if (decorative) {
    return <span className={`spinner ${className}`} style={style} aria-hidden="true" />
  }
  return (
    <span role="status" className={`inline-flex ${className}`}>
      <span className="spinner" style={style} aria-hidden="true" />
      <span className="sr-only">{label ?? t('common.loading')}</span>
    </span>
  )
}

export default Spinner
