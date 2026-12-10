// Parcel tracking: search by tracking number and a vertical status timeline
// from GET /api/orders/track/{tracking_number}, refreshed every 5 s until delivered
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router-dom'
import api from '../api'
import ErrorState from '../components/ErrorState'
import PageContainer from '../components/PageContainer'
import StatusBadge from '../components/StatusBadge'
import { getErrorKey } from '../utils/apiErrors'
import { formatLocalDateTime } from '../utils/format'
import { getStatusLabel } from '../utils/orderStatus'
import Button from '../components/ui/Button'
import GlassSurface from '../components/ui/GlassSurface'
import Skeleton from '../components/ui/Skeleton'
import { IconCheck } from '../components/ui/icons'

const TRACKING_PATTERN = /^DS-[A-Z0-9]{10}$/
const EXAMPLE_NUMBER = 'DS-1A2B3C4D5E'
// Translation keys of the lookup errors
const FORMAT_ERROR = 'tracking.formatError'
const NOT_FOUND_ERROR = 'tracking.notFound'
const POLL_INTERVAL_MS = 5000

// 404 TRACKING_NOT_FOUND (missing or someone else's parcel) or 422 (rejected format)
function isNotFound(error) {
  const status = error.response?.status
  return (
    (status === 404 && error.response?.data?.error?.code === 'TRACKING_NOT_FOUND') ||
    status === 422
  )
}

function TrackingPage() {
  const { t } = useTranslation()
  const params = useParams()
  const navigate = useNavigate()
  const trackingNumber = params.trackingNumber?.toUpperCase() ?? ''
  const [value, setValue] = useState(trackingNumber)
  // Translation key of the form error ('' when there is none)
  const [formError, setFormError] = useState('')
  const [attempt, setAttempt] = useState(0)
  // Last server answer together with the request key it belongs to (error is a translation key)
  const [result, setResult] = useState({ key: null, parcel: null, notFound: false, error: null })

  // No request for an empty or malformed number
  const isValidNumber = TRACKING_PATTERN.test(trackingNumber)
  const requestKey = isValidNumber ? JSON.stringify([trackingNumber, attempt]) : null
  // Answers for another number (or an older attempt) are never shown
  const current = requestKey !== null && result.key === requestKey ? result : null
  // Skeleton only until the first answer; background refreshes keep the old data on screen
  const isLoading = requestKey !== null && current === null

  useEffect(() => {
    if (requestKey === null) return
    const [number] = JSON.parse(requestKey)
    const controller = new AbortController()
    let stopped = false
    let timer = null

    // One request at a time: the next poll is scheduled only after this one finishes
    function poll(isFirst) {
      api
        .get(`/api/orders/track/${encodeURIComponent(number)}`, { signal: controller.signal })
        .then((response) => {
          if (stopped) return
          setResult({ key: requestKey, parcel: response.data, notFound: false, error: null })
          // Delivered is the final status: stop polling
          if (response.data.status !== 'DELIVERED') {
            timer = setTimeout(() => poll(false), POLL_INTERVAL_MS)
          }
        })
        .catch((error) => {
          if (stopped) return
          const notFound = isNotFound(error)
          if (isFirst || notFound) {
            setResult({
              key: requestKey,
              parcel: null,
              notFound,
              error: notFound ? null : getErrorKey(error, 'tracking.loadError'),
            })
            return
          }
          // Failed background refresh: keep the last data and try again on the next tick
          timer = setTimeout(() => poll(false), POLL_INTERVAL_MS)
        })
    }

    poll(true)

    // Number changed, retry pressed or page left: stop the timer and drop the request
    return () => {
      stopped = true
      clearTimeout(timer)
      controller.abort()
    }
  }, [requestKey])

  function handleSubmit(event) {
    event.preventDefault()
    const normalized = value.trim().toUpperCase()
    if (!TRACKING_PATTERN.test(normalized)) {
      setFormError(FORMAT_ERROR)
      return
    }
    setFormError('')
    setValue(normalized)
    navigate(`/tracking/${normalized}`)
  }

  let lookupError = ''
  if (trackingNumber && !isValidNumber) lookupError = FORMAT_ERROR
  else if (current?.notFound) lookupError = NOT_FOUND_ERROR
  const errorKey = formError || lookupError
  const error = errorKey ? t(errorKey, { example: EXAMPLE_NUMBER }) : ''

  const parcel = current?.parcel ?? null

  return (
    <PageContainer title={t('tracking.title')} subtitle={t('tracking.subtitle')}>
      <form onSubmit={handleSubmit} noValidate className="flex max-w-xl flex-col">
        <label htmlFor="tracking-number" className="sr-only">
          {t('common.trackingNumber')}
        </label>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
          <div className="flex min-w-0 flex-1 flex-col">
            <div className={`field-pill sm:min-h-[50px] ${error ? 'is-invalid' : ''}`}>
              <input
                id="tracking-number"
                type="text"
                placeholder={t('tracking.placeholder', { example: EXAMPLE_NUMBER })}
                autoComplete="off"
                value={value}
                onChange={(event) => {
                  setValue(event.target.value)
                  setFormError('')
                }}
                aria-invalid={error ? 'true' : undefined}
                aria-describedby={error ? 'tracking-error' : undefined}
                className="uppercase placeholder:normal-case"
              />
            </div>
            {error && (
              <p id="tracking-error" role="alert" className="field-error mt-1.5 px-5">
                {error}
              </p>
            )}
          </div>
          <Button type="submit" className="shrink-0">
            {t('tracking.track')}
          </Button>
        </div>
      </form>

      {isLoading && !formError && (
        <div className="mt-8 max-w-md">
          <Skeleton className="h-80 w-full rounded-3xl" />
          <span role="status" className="sr-only">
            {t('common.loading')}
          </span>
        </div>
      )}

      {current?.error && !formError && (
        <div className="max-w-xl">
          <ErrorState message={t(current.error)} onRetry={() => setAttempt((count) => count + 1)} />
        </div>
      )}

      {parcel && !formError && (
        <GlassSurface as="section" className="mt-8 max-w-md p-6" aria-labelledby="parcel-title">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <h2 id="parcel-title" className="text-h4 break-all">
              {parcel.tracking_number}
            </h2>
            {/* Polite live region: screen readers hear the status when polling changes it */}
            <span aria-live="polite">
              <StatusBadge status={parcel.status} />
            </span>
          </div>

          <ol className="flex flex-col">
            {parcel.timeline.map((step, index) => {
              // Current = the reported status; done = reached earlier steps; the rest are inactive
              const isCurrent = step.status === parcel.status
              const isDone = step.is_reached && !isCurrent
              const isLast = index === parcel.timeline.length - 1

              return (
                <li key={step.status} className={`relative flex gap-4 ${isLast ? '' : 'pb-6'}`}>
                  {!isLast && (
                    <span
                      className={`absolute bottom-0 left-[11px] top-6 w-0.5 ${isDone ? 'bg-accent' : 'bg-input/30'}`}
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={`timeline-dot ${isCurrent ? 'is-current' : isDone ? 'is-done' : ''}`}
                    aria-hidden="true"
                  >
                    {(isDone || isCurrent) && <IconCheck />}
                  </span>
                  <div className="flex flex-col">
                    <span className={`text-body-m font-bold ${isCurrent ? 'text-accent' : step.is_reached ? '' : 'text-secondary'}`}>
                      {getStatusLabel(step.status, t)}
                      {isCurrent && <span className="sr-only"> {t('tracking.currentStatus')}</span>}
                    </span>
                    <span className="text-caption text-secondary">
                      {step.is_reached
                        ? formatLocalDateTime(step.reached_at)
                        : t('tracking.expected', { date: formatLocalDateTime(step.reached_at) })}
                    </span>
                  </div>
                </li>
              )
            })}
          </ol>

          <p className="mt-6 border-t border-input/35 pt-4 text-body-s">
            <span className="text-secondary">
              {parcel.status === 'DELIVERED' ? t('tracking.delivered') : t('tracking.estimatedDelivery')}{' '}
            </span>
            <span className="font-bold">{formatLocalDateTime(parcel.estimated_delivery_at)}</span>
          </p>
        </GlassSurface>
      )}
    </PageContainer>
  )
}

export default TrackingPage
