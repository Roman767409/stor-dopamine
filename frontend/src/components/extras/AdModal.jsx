// Simulated rewarded ad (Extras). POST /api/extras/ads/start gives a signed session
// token; after a countdown of `min_seconds` the reward button calls
// POST /api/extras/ads/complete with it. Closing the dialog earlier just drops the
// token, so there is no reward. The backend checks the time again on its own.
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import api from '../../api'
import Modal from '../Modal'
import { getApiError } from '../../utils/apiErrors'
import { formatDp, formatLocalDateTime } from '../../utils/format'
import { btnPrimary, btnSecondary } from '../../utils/styles'

const TICK_MS = 250

// Message for a failed start/complete request: { key, params, canRestart }
function adError(error, fallbackKey) {
  const apiError = getApiError(error)
  switch (apiError?.code) {
    case 'AD_LIMIT_REACHED': {
      const nextAt = apiError.details?.next_available_at
      return nextAt
        ? { key: 'extras.ad.errors.limitUntil', params: { time: formatLocalDateTime(nextAt) } }
        : { key: 'extras.ad.errors.limit' }
    }
    case 'AD_TOKEN_INVALID':
      return { key: 'extras.ad.errors.invalid', canRestart: true }
    default:
      return {
        key: error?.response ? fallbackKey : 'errors.network',
        canRestart: fallbackKey === 'extras.ad.errors.startFailed',
      }
  }
}

// rewardDp: DP for one ad (for the texts); onRewarded(data) gets the complete response;
// onLimit() lets the page reload its state after AD_LIMIT_REACHED
function AdModal({ rewardDp, onClose, onRewarded, onLimit }) {
  const { t } = useTranslation()
  // starting -> watching -> claiming; error when the session cannot go on
  const [phase, setPhase] = useState('starting')
  const [token, setToken] = useState(null)
  const [deadline, setDeadline] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(null)
  // { key, params, canRestart } or null
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const claimLockRef = useRef(false)
  const onLimitRef = useRef(onLimit)

  useEffect(() => {
    onLimitRef.current = onLimit
  })

  // A new ad session on open and on "Watch again"
  useEffect(() => {
    const controller = new AbortController()
    api
      .post('/api/extras/ads/start', null, { signal: controller.signal })
      .then(({ data }) => {
        setToken(data.ad_token)
        setDeadline(Date.now() + data.min_seconds * 1000)
        setSecondsLeft(data.min_seconds)
        setPhase('watching')
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return
        if (getApiError(requestError)?.code === 'AD_LIMIT_REACHED') onLimitRef.current?.()
        setError(adError(requestError, 'extras.ad.errors.startFailed'))
        setPhase('error')
      })
    return () => controller.abort()
  }, [attempt])

  // Countdown from the real clock, so a throttled background tab does not slow it down
  useEffect(() => {
    if (phase !== 'watching' || secondsLeft === 0) return undefined
    const timer = setInterval(() => {
      setSecondsLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)))
    }, TICK_MS)
    return () => clearInterval(timer)
  }, [phase, deadline, secondsLeft])

  function restart() {
    setError(null)
    setToken(null)
    setSecondsLeft(null)
    setPhase('starting')
    setAttempt((value) => value + 1)
  }

  async function claim() {
    if (claimLockRef.current || !token) return
    claimLockRef.current = true
    setPhase('claiming')
    setError(null)
    try {
      const { data } = await api.post('/api/extras/ads/complete', { ad_token: token })
      onRewarded(data)
    } catch (requestError) {
      const apiError = getApiError(requestError)
      if (apiError?.code === 'AD_TOO_EARLY') {
        // The server clock disagrees a little: wait the extra seconds it asks for
        const extra = Math.max(1, Number(apiError.details?.retry_after_seconds) || 1)
        setDeadline(Date.now() + extra * 1000)
        setSecondsLeft(extra)
        setError({ key: 'extras.ad.errors.tooEarly', params: { count: extra } })
        setPhase('watching')
      } else {
        if (apiError?.code === 'AD_LIMIT_REACHED') onLimitRef.current?.()
        const failure = adError(requestError, 'extras.ad.errors.claimFailed')
        setError(failure)
        // A network error or a server error keeps the session: the token is still valid
        setPhase(apiError?.code ? 'error' : 'watching')
      }
    } finally {
      claimLockRef.current = false
    }
  }

  const isReady = phase === 'watching' && secondsLeft === 0
  const dp = formatDp(rewardDp)

  return (
    <Modal title={t('extras.ad.title')} onClose={onClose}>
      <div className="flex flex-col gap-4">
        {/* The "ad" itself: a placeholder, nothing is loaded from outside */}
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-300 bg-gray-100 px-4 py-8 text-center">
          <p className="text-5xl sm:text-6xl font-black tracking-wide break-words max-w-full" aria-hidden="true">
            {t('extras.ad.label')}
          </p>
          <p className="text-gray-600">{t('extras.ad.placeholder')}</p>
        </div>

        {phase === 'starting' && (
          <p role="status" className="text-sm text-gray-600">
            {t('extras.ad.starting')}
          </p>
        )}

        {(phase === 'watching' || phase === 'claiming') && (
          <div className="flex flex-col items-center gap-1">
            {secondsLeft > 0 && (
              <p role="timer" aria-live="off" className="text-3xl font-bold tabular-nums">
                {t('extras.ad.countdown', { count: secondsLeft })}
              </p>
            )}
            {/* Announced once, when the reward becomes available */}
            <p role="status" className="text-sm text-gray-600 min-h-5 text-center">
              {isReady || phase === 'claiming' ? t('extras.ad.ready') : t('extras.ad.closeHint')}
            </p>
          </div>
        )}

        {error && (
          <p role="alert" className="text-sm text-red-600">
            {t(error.key, error.params)}
          </p>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <button type="button" onClick={onClose} disabled={phase === 'claiming'} className={btnSecondary}>
            {t('extras.ad.close')}
          </button>
          {phase === 'error' && error?.canRestart ? (
            <button type="button" onClick={restart} className={btnPrimary}>
              {t('extras.ad.restart')}
            </button>
          ) : (
            phase !== 'error' && (
              <button
                type="button"
                onClick={claim}
                disabled={!isReady}
                className={btnPrimary}
              >
                {phase === 'claiming' ? t('extras.ad.claiming') : t('extras.ad.claim', { dp })}
              </button>
            )
          )}
        </div>
      </div>
    </Modal>
  )
}

export default AdModal
