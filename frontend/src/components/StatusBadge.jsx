// Order status pill (screenshots 29, 30, 32): soft accent for the steps on the way,
// success colors for Delivered, neutral for Created. Every pair keeps 4.5:1 text contrast.
import { useTranslation } from 'react-i18next'
import { getStatusLabel } from '../utils/orderStatus'

const STATUS_COLORS = {
  CREATED: 'bg-neutral-soft text-primary',
  PROCESSING: 'bg-accent-soft text-accent',
  IN_TRANSIT: 'bg-accent-soft text-accent',
  DELIVERED: 'bg-success-soft text-success',
}

function StatusBadge({ status }) {
  const { t } = useTranslation()
  const colors = STATUS_COLORS[status] ?? STATUS_COLORS.CREATED
  return <span className={`badge ${colors}`}>{getStatusLabel(status, t)}</span>
}

export default StatusBadge
