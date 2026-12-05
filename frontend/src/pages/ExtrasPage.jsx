// Extras: a demo of in-app monetization with no real money.
// Three cards from GET /api/extras: the winter theme (bought with DP), a DP pack
// "paid" with a test card, and DP for watching a simulated ad.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import api from '../api'
import { useAuth } from '../context/AuthContext'
import ErrorState from '../components/ErrorState'
import LoadingSkeleton from '../components/LoadingSkeleton'
import PageContainer from '../components/PageContainer'
import AdModal from '../components/extras/AdModal'
import CardPaymentModal from '../components/extras/CardPaymentModal'
import { getApiError, getErrorKey } from '../utils/apiErrors'
import { formatDp, formatEur, formatLocalDateTime } from '../utils/format'
import { makeIdempotencyKey } from '../utils/requestKey'
import { btnPrimary, btnSecondary, cardClass } from '../utils/styles'
import { DEFAULT_THEME, WINTER_THEME } from '../utils/theme'

const badgeClass = 'rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800'

// The page state with the themes taken from a theme endpoint response
function withThemes(data, { active_theme: active, owned_themes: owned }) {
  return {
    ...data,
    active_theme: active,
    themes: data.themes.map((theme) => ({
      ...theme,
      owned: owned.includes(theme.id),
      active: theme.id === active,
    })),
  }
}

function ExtraCard({ title, price, badges, children }) {
  return (
    <section className={`${cardClass} flex flex-col gap-4`} aria-label={title}>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h2 className="text-lg font-bold">{title}</h2>
          {badges.length > 0 && (
            <ul className="flex flex-wrap gap-1.5">
              {badges.map((badge) => (
                <li key={badge} className={badgeClass}>
                  {badge}
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="text-2xl font-bold">{price}</p>
      </div>
      {children}
    </section>
  )
}

function ExtrasPage() {
  const { t } = useTranslation()
  const { updateBalance, updateUser } = useAuth()
  const [data, setData] = useState(null)
  const [status, setStatus] = useState('loading')
  const [reloadCount, setReloadCount] = useState(0)
  // 'ad' | 'card' | null
  const [openModal, setOpenModal] = useState(null)
  // Result of the last action: { key, params, isError }
  const [notice, setNotice] = useState(null)
  const [isThemeBusy, setIsThemeBusy] = useState(false)
  const themeLockRef = useRef(false)
  // Kept for a retry of the same theme purchase after a network error
  const themeKeyRef = useRef(null)

  // Server state is the truth: the balance and the theme in the header follow it
  const applyOverview = useCallback(
    (overview) => {
      setData(overview)
      updateBalance(overview.balance)
      updateUser({ active_theme: overview.active_theme })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- context setters are stable in practice
    []
  )

  useEffect(() => {
    const controller = new AbortController()
    api
      .get('/api/extras', { signal: controller.signal })
      .then((response) => {
        applyOverview(response.data)
        setStatus('ready')
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('error')
      })
    return () => controller.abort()
  }, [reloadCount, applyOverview])

  // Quiet reload after an ad limit error, so the card shows the next free time
  function reload() {
    setReloadCount((count) => count + 1)
  }

  const winter = data?.themes.find((theme) => theme.id === WINTER_THEME)
  const paidPack = data?.packs.find((pack) => pack.kind === 'paid')
  const adPack = data?.packs.find((pack) => pack.kind === 'ad')

  async function runThemeAction(request, successKey) {
    if (themeLockRef.current) return
    themeLockRef.current = true
    setIsThemeBusy(true)
    setNotice(null)
    try {
      const { data: result } = await request()
      setData((prev) => withThemes(prev, result))
      updateBalance(result.new_balance)
      updateUser({ active_theme: result.active_theme })
      setNotice({ key: successKey, isError: false })
      return true
    } catch (error) {
      setNotice({ key: getErrorKey(error, 'extras.theme.error'), isError: true })
      return Boolean(getApiError(error))
    } finally {
      themeLockRef.current = false
      setIsThemeBusy(false)
    }
  }

  async function buyTheme() {
    themeKeyRef.current ??= makeIdempotencyKey()
    const done = await runThemeAction(
      () =>
        api.post(`/api/extras/themes/${WINTER_THEME}/purchase`, null, {
          headers: { 'Idempotency-Key': themeKeyRef.current },
        }),
      'extras.theme.bought'
    )
    // Keep the key only when the outcome is unknown (network error)
    if (done) themeKeyRef.current = null
  }

  function selectTheme(theme) {
    runThemeAction(
      () => api.put('/api/extras/theme', { theme }),
      theme === WINTER_THEME ? 'extras.theme.enabled' : 'extras.theme.disabled'
    )
  }

  function handlePaid(result) {
    setOpenModal(null)
    updateBalance(result.new_balance)
    setData((prev) => ({ ...prev, balance: result.new_balance }))
    setNotice({ key: 'extras.paid.done', params: { dp: formatDp(result.dp_amount) }, isError: false })
  }

  function handleRewarded(result) {
    setOpenModal(null)
    updateBalance(result.new_balance)
    setData((prev) => ({ ...prev, balance: result.new_balance, ads: result.ads }))
    setNotice({ key: 'extras.ad.done', params: { dp: formatDp(result.dp_amount) }, isError: false })
  }

  if (status === 'loading' && !data) {
    return (
      <PageContainer title={t('extras.title')}>
        <LoadingSkeleton count={3} gridClassName="grid-cols-1 md:grid-cols-3 gap-6" />
      </PageContainer>
    )
  }
  if (status === 'error' && !data) {
    return (
      <PageContainer title={t('extras.title')}>
        <ErrorState message={t('extras.loadError')} onRetry={reload} />
      </PageContainer>
    )
  }

  const ads = data.ads
  const winterBadges = [
    winter.owned && t('extras.owned'),
    winter.active && t('extras.active'),
  ].filter(Boolean)

  return (
    <PageContainer title={t('extras.title')}>
      <div className="flex flex-col gap-6">
        <p
          role="note"
          className="rounded-lg border border-yellow-300 bg-yellow-100 px-4 py-3 text-sm font-medium text-yellow-900"
        >
          {t('extras.demo')}
        </p>
        <p className="text-gray-600 -mt-2">{t('extras.intro')}</p>

        <p
          role="status"
          className={`text-sm font-medium min-h-5 ${notice?.isError ? 'text-red-600' : 'text-green-700'}`}
        >
          {notice ? t(notice.key, notice.params) : ''}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <ExtraCard title={t('extras.theme.title')} price={formatDp(winter.price_dp)} badges={winterBadges}>
            <p className="text-sm text-gray-600 flex-1">{t('extras.theme.text')}</p>
            {!winter.owned ? (
              <button type="button" onClick={buyTheme} disabled={isThemeBusy} className={btnPrimary}>
                {t('extras.theme.buy', { price: formatDp(winter.price_dp) })}
              </button>
            ) : winter.active ? (
              <button
                type="button"
                onClick={() => selectTheme(DEFAULT_THEME)}
                disabled={isThemeBusy}
                className={btnSecondary}
              >
                {t('extras.theme.turnOff')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => selectTheme(WINTER_THEME)}
                disabled={isThemeBusy}
                className={btnPrimary}
              >
                {t('extras.theme.turnOn')}
              </button>
            )}
          </ExtraCard>

          <ExtraCard
            title={t('extras.paid.title', {
              dp: formatDp(paidPack.dp_amount),
              price: formatEur(paidPack.price_eur),
            })}
            price={formatEur(paidPack.price_eur)}
            badges={[t('extras.simulated')]}
          >
            <p className="text-sm text-gray-600 flex-1">{t('extras.paid.text')}</p>
            <button
              type="button"
              onClick={() => {
                setNotice(null)
                setOpenModal('card')
              }}
              className={btnPrimary}
            >
              {t('extras.paid.buy')}
            </button>
          </ExtraCard>

          <ExtraCard
            title={t('extras.ad.cardTitle', { dp: formatDp(adPack.dp_amount) })}
            price={t('extras.ad.free')}
            badges={[t('extras.simulated')]}
          >
            <div className="text-sm text-gray-600 flex-1 flex flex-col gap-1">
              <p>{t('extras.ad.cardText', { seconds: ads.min_seconds })}</p>
              <p className="font-medium text-gray-900">
                {t('extras.ad.left', { remaining: ads.remaining, limit: ads.daily_limit })}
              </p>
              {ads.remaining === 0 && ads.next_available_at && (
                <p>{t('extras.ad.nextAt', { time: formatLocalDateTime(ads.next_available_at) })}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setNotice(null)
                setOpenModal('ad')
              }}
              disabled={ads.remaining === 0}
              className={btnPrimary}
            >
              {t('extras.ad.watch')}
            </button>
          </ExtraCard>
        </div>
      </div>

      {openModal === 'card' && (
        <CardPaymentModal pack={paidPack} onClose={() => setOpenModal(null)} onPaid={handlePaid} />
      )}
      {openModal === 'ad' && (
        <AdModal
          rewardDp={adPack.dp_amount}
          onClose={() => setOpenModal(null)}
          onRewarded={handleRewarded}
          onLimit={reload}
        />
      )}
    </PageContainer>
  )
}

export default ExtrasPage
