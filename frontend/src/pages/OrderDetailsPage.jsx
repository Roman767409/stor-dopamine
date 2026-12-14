// Order details from GET /api/orders/{order_id}: items, shipping address, tracking number, status and total
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import api from '../api'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import LoadingSkeleton from '../components/LoadingSkeleton'
import PageContainer from '../components/PageContainer'
import StatusBadge from '../components/StatusBadge'
import { getErrorKey } from '../utils/apiErrors'
import { isLanguageReload, makeRequestKey } from '../utils/requestKey'
import { formatDp, formatLocalDateTime } from '../utils/format'
import ProductImage from '../components/ProductImage'
import Button from '../components/ui/Button'
import GlassSurface from '../components/ui/GlassSurface'
import { IconChevronLeft, IconPackage } from '../components/ui/icons'

// 404 ORDER_NOT_FOUND (missing or someone else's order) or 422 (id is not a UUID)
function isNotFound(error) {
  const status = error.response?.status
  return (
    (status === 404 && error.response?.data?.error?.code === 'ORDER_NOT_FOUND') ||
    status === 422
  )
}

function OrderDetailsPage() {
  const { t, i18n } = useTranslation()
  const { id } = useParams()
  const [attempt, setAttempt] = useState(0)
  // Last server response together with the request key it belongs to (error is a translation key)
  const [result, setResult] = useState({ key: null, order: null, notFound: false, error: null })

  // The language is part of the key: line titles come localized
  const requestKey = makeRequestKey([id, attempt], i18n.language)
  // After a language switch the order stays on screen until the new titles arrive
  const isLoading = result.key !== requestKey && !isLanguageReload(result.key, requestKey)

  useEffect(() => {
    // Ignore the response if the route changed while the request was in flight
    let cancelled = false
    const [orderId] = JSON.parse(requestKey)

    api
      .get(`/api/orders/${encodeURIComponent(orderId)}`)
      .then((response) => {
        if (cancelled) return
        setResult({ key: requestKey, order: response.data, notFound: false, error: null })
      })
      .catch((error) => {
        if (cancelled) return
        setResult({
          key: requestKey,
          order: null,
          notFound: isNotFound(error),
          error: getErrorKey(error, 'orders.loadOrderError'),
        })
      })

    return () => {
      cancelled = true
    }
  }, [requestKey])

  if (isLoading) {
    return (
      <PageContainer title={t('orders.detailsTitle')}>
        <LoadingSkeleton variant="list" count={3} />
      </PageContainer>
    )
  }

  if (result.notFound) {
    return (
      <PageContainer>
        <EmptyState
          icon={<IconPackage />}
          headingLevel="h1"
          title={t('orders.notFound')}
          text={t('orders.notFoundText')}
          actionLabel={t('orders.backToOrders')}
          actionTo="/orders"
        />
      </PageContainer>
    )
  }

  if (result.error) {
    return (
      <PageContainer title={t('orders.detailsTitle')}>
        <ErrorState message={t(result.error)} onRetry={() => setAttempt((value) => value + 1)} />
      </PageContainer>
    )
  }

  const { order } = result
  const address = order.shipping_address

  return (
    <PageContainer
      title={t('orders.detailsTitle')}
      breadcrumbs={[
        { label: t('header.home'), to: '/' },
        { label: t('header.myOrders'), to: '/orders' },
        { label: order.tracking_number },
      ]}
      actions={<StatusBadge status={order.status} />}
    >
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <GlassSurface as="section" className="px-4 py-2 sm:px-6" aria-label={t('orders.items')}>
          <table className="w-full text-left text-body-s">
            <thead className="text-caption text-secondary">
              <tr>
                <th scope="col" className="py-3 pr-4 font-normal">
                  {t('orders.product')}
                </th>
                <th scope="col" className="px-2 py-3 text-right font-normal">
                  {t('orders.qty')}
                </th>
                <th scope="col" className="hidden px-2 py-3 text-right font-normal sm:table-cell">
                  {t('common.price')}
                </th>
                <th scope="col" className="py-3 pl-2 text-right font-normal">
                  {t('orders.sum')}
                </th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.product_id} className="border-t border-input/35">
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-3">
                      <ProductImage url={item.image_url} title={item.title} categorySlug={item.category_slug} className="w-12 shrink-0 rounded-xl" />
                      <div className="min-w-0">
                        <span className="font-bold break-words">{item.title}</span>
                        <span className="block text-micro text-secondary sm:hidden">
                          {t('orders.each', { price: formatDp(item.price_at_purchase) })}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-2 py-3 text-right">{item.quantity}</td>
                  <td className="hidden whitespace-nowrap px-2 py-3 text-right sm:table-cell">
                    {formatDp(item.price_at_purchase)}
                  </td>
                  <td className="whitespace-nowrap py-3 pl-2 text-right font-bold">{formatDp(item.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex items-baseline justify-end gap-6 border-t border-input/35 py-4">
            <span className="text-body-s text-secondary">{t('common.total')}</span>
            <span className="text-h3 text-accent whitespace-nowrap">{formatDp(order.total_price)}</span>
          </div>
        </GlassSurface>

        <GlassSurface as="aside" className="flex flex-col gap-5 p-6 text-body-s">
          <div>
            <h2 className="text-caption text-secondary">{t('common.trackingNumber')}</h2>
            <p className="font-bold break-all">{order.tracking_number}</p>
          </div>
          <div>
            <h2 className="text-caption text-secondary">{t('orders.orderedOn')}</h2>
            <p className="font-bold">{formatLocalDateTime(order.created_at)}</p>
          </div>
          <div>
            <h2 className="text-caption text-secondary">{t('orders.shippingAddress')}</h2>
            <address className="not-italic font-semibold">
              {address.full_name}
              <br />
              {address.line1}
              <br />
              {address.postal_code} {address.city}
              <br />
              {address.country}
            </address>
          </div>
          <Button as={Link} to={`/tracking/${order.tracking_number}`} state={{ order }} size="s" className="self-start">
            {t('common.trackParcel')}
          </Button>
        </GlassSurface>
      </div>

      <Button as={Link} to="/orders" variant="secondary" size="s" icon={<IconChevronLeft />} className="mt-8">
        {t('orders.backToOrders')}
      </Button>
    </PageContainer>
  )
}

export default OrderDetailsPage
