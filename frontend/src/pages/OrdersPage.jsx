// "My orders" screen: paginated list of the current user's orders from GET /api/orders
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router-dom'
import api from '../api'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import LoadingSkeleton from '../components/LoadingSkeleton'
import PageContainer from '../components/PageContainer'
import StatusBadge from '../components/StatusBadge'
import { getErrorKey } from '../utils/apiErrors'
import { isLanguageReload, makeRequestKey } from '../utils/requestKey'
import { formatDp, formatLocalDate } from '../utils/format'
import Pagination from '../components/Pagination'
import { IconPackage } from '../components/ui/icons'

const PAGE_SIZE = 10

// Reads a positive page number from the URL, falling back to 1
function parsePage(value) {
  const page = Number.parseInt(value, 10)
  return Number.isInteger(page) && page >= 1 ? page : 1
}

function OrdersPage() {
  const { t, i18n } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  // Page lives in the URL so "Back" from order details returns to the same page
  const page = parsePage(searchParams.get('page'))
  const [attempt, setAttempt] = useState(0)
  // Last server response together with the request key it belongs to (error is a translation key)
  const [result, setResult] = useState({ key: null, items: [], total: 0, error: null })

  // The language is part of the key so the list is fetched again after a switch
  const requestKey = makeRequestKey([page, attempt], i18n.language)
  // Loading until the stored response matches the current request;
  // after a language switch the current list stays on screen meanwhile
  const isLoading = result.key !== requestKey && !isLanguageReload(result.key, requestKey)

  function goToPage(nextPage) {
    setSearchParams(nextPage > 1 ? { page: String(nextPage) } : {})
  }

  useEffect(() => {
    // Ignore the response if the page changed while the request was in flight
    let cancelled = false
    const [requestPage] = JSON.parse(requestKey)

    api
      .get('/api/orders', { params: { page: requestPage, page_size: PAGE_SIZE } })
      .then((response) => {
        if (cancelled) return
        const { items, total } = response.data
        setResult({ key: requestKey, items, total, error: null })
        // Page is past the end (e.g. edited URL): jump to the last existing page
        const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE))
        if (requestPage > lastPage) {
          setSearchParams(lastPage > 1 ? { page: String(lastPage) } : {}, { replace: true })
        }
      })
      .catch((error) => {
        if (cancelled) return
        setResult({
          key: requestKey,
          items: [],
          total: 0,
          error: getErrorKey(error, 'orders.loadError'),
        })
      })

    return () => {
      cancelled = true
    }
  }, [requestKey, setSearchParams])

  const { items: orders, total, error } = result
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <PageContainer title={t('orders.title')}>
      {isLoading && <LoadingSkeleton variant="list" />}

      {!isLoading && error && (
        <ErrorState message={t(error)} onRetry={() => setAttempt((value) => value + 1)} />
      )}

      {!isLoading && !error && orders.length === 0 && (
        <EmptyState
          icon={<IconPackage />}
          title={t('orders.emptyTitle')}
          text={t('orders.emptyText')}
          actionLabel={t('common.goToShop')}
          actionTo="/shop"
        />
      )}

      {!isLoading && !error && orders.length > 0 && (
        <>
          <ul className="flex flex-col gap-4">
            {orders.map((order) => (
              <li
                key={order.order_id}
                className="glass flex flex-col gap-4 rounded-3xl p-5 md:flex-row md:items-center md:gap-6 md:px-6"
              >
                <dl className="grid min-w-0 flex-1 grid-cols-2 gap-4 sm:grid-cols-4 sm:items-center">
                  <div>
                    <dt className="text-caption text-secondary">{t('orders.date')}</dt>
                    <dd className="text-label-m font-bold">{formatLocalDate(order.created_at)}</dd>
                  </div>
                  <div>
                    <dt className="text-caption text-secondary">{t('common.trackingNumber')}</dt>
                    <dd className="text-label-m font-bold break-all">{order.tracking_number}</dd>
                  </div>
                  <div>
                    <dt className="text-caption text-secondary">{t('common.total')}</dt>
                    <dd className="text-price whitespace-nowrap">{formatDp(order.total_price)}</dd>
                    <dd className="text-micro text-secondary">
                      {t('common.itemsCount', { count: order.items_count })}
                    </dd>
                  </div>
                  <div>
                    <dt className="sr-only">{t('common.status')}</dt>
                    <dd>
                      <StatusBadge status={order.status} />
                    </dd>
                  </div>
                </dl>
                <div className="flex shrink-0 gap-3">
                  <Link to={`/orders/${order.order_id}`} className="btn btn-secondary btn-s flex-1">
                    {t('orders.details')}
                  </Link>
                  {/* Same as the success page: the order goes in state for the tracking screen */}
                  <Link
                    to={`/tracking/${order.tracking_number}`}
                    state={{ order }}
                    className="btn btn-accent btn-s flex-1"
                  >
                    {t('orders.track')}
                  </Link>
                </div>
              </li>
            ))}
          </ul>

          <Pagination page={page} totalPages={totalPages} onChange={goToPage} className="mt-10" />
        </>
      )}
    </PageContainer>
  )
}

export default OrdersPage
