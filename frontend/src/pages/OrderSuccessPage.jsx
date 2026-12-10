// Order placed (screenshot 15): a centered glass card without a page header: check mark,
// title, how much real money was kept, the tracking number, total and new balance, and the
// "Track parcel" / "Continue shopping" buttons.
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation } from 'react-router-dom'
import PageContainer from '../components/PageContainer'
import Button from '../components/ui/Button'
import GlassSurface from '../components/ui/GlassSurface'
import { IconCheck } from '../components/ui/icons'
import { formatDp } from '../utils/format'

function OrderSuccessPage() {
  const { t } = useTranslation()
  const location = useLocation()
  const order = location.state?.order
  const newBalance = location.state?.newBalance

  // Opened directly, without an order from the checkout
  if (!order) {
    return <Navigate to="/shop" replace />
  }

  return (
    <PageContainer>
      <GlassSurface radius="2xl" className="mx-auto flex max-w-md flex-col items-center gap-5 px-6 py-10 text-center sm:px-10">
        <div
          className="grid h-20 w-20 place-items-center rounded-full bg-accent-soft text-accent transition duration-500 ease-out starting:scale-50 starting:opacity-0 motion-reduce:transition-none"
          aria-hidden="true"
        >
          <IconCheck size={36} strokeWidth="2" />
        </div>

        <div className="flex flex-col gap-2">
          <h1 className="text-h2">{t('orders.success.title')}</h1>
          <p className="text-body-m text-secondary">{t('orders.success.kept', { amount: formatDp(order.total_price) })}</p>
        </div>

        <div className="glass w-full rounded-2xl px-5 py-3">
          <p className="text-caption text-secondary">{t('common.trackingNumber')}</p>
          <p className="font-heading text-label-title font-bold break-all">{order.tracking_number}</p>
        </div>

        <dl className="flex w-full flex-col gap-1 text-body-s">
          <div className="flex justify-between gap-4">
            <dt className="text-secondary">{t('common.total')}</dt>
            <dd className="font-semibold whitespace-nowrap">{formatDp(order.total_price)}</dd>
          </div>
          {newBalance !== undefined && (
            <div className="flex justify-between gap-4">
              <dt className="text-secondary">{t('orders.success.newBalance')}</dt>
              <dd className="font-semibold whitespace-nowrap">{formatDp(newBalance)}</dd>
            </div>
          )}
        </dl>

        <div className="flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
          <Button as={Link} to={`/tracking/${order.tracking_number}`} state={{ order }} size="s" className="sm:flex-1">
            {t('common.trackParcel')}
          </Button>
          <Button as={Link} to="/shop" variant="secondary" size="s" className="sm:flex-1">
            {t('orders.success.continueShopping')}
          </Button>
        </div>
      </GlassSurface>
    </PageContainer>
  )
}

export default OrderSuccessPage
