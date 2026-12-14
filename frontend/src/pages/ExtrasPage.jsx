// Extras (screenshots 45-51): a demo of in-app monetization with no real money.
// Three glass cards from GET /api/extras: the winter theme and a DP pack, both "paid"
// with the test card (the same payment dialog), and DP for watching a simulated ad.
// Results come as toasts: success for purchases and rewards, info when the theme is
// switched, errors stay until closed.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import api from '../api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import ErrorState from '../components/ErrorState'
import LoadingSkeleton from '../components/LoadingSkeleton'
import PageContainer from '../components/PageContainer'
import AdModal from '../components/extras/AdModal'
import CardPaymentModal from '../components/extras/CardPaymentModal'
import { Badge } from '../components/ui/Badge'
import Button from '../components/ui/Button'
import GlassSurface from '../components/ui/GlassSurface'
import { getErrorKey } from '../utils/apiErrors'
import { formatDp, formatEur, formatLocalDateTime } from '../utils/format'
import { focusRing } from '../utils/styles'
import { DEFAULT_THEME, WINTER_THEME } from '../utils/theme'

// Address of the DP pack card: /extras#dp-pack, the link on the balance in the header
const PACK_ANCHOR = 'dp-pack'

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

// One offer: title and badges, the price (H2, accent), the text and the action.
// Long words never leave the card: the price shrinks with it (.extra-card), the rest wraps.
// `anchor`: id of the card for links; such a card can take the focus.
function ExtraCard({ id, title, price, badges, children, action, anchor }) {
  return (
    <GlassSurface
      as="section"
      id={anchor}
      tabIndex={anchor ? -1 : undefined}
      aria-labelledby={`${id}-title`}
      className={`extra-card flex min-w-0 flex-col gap-4 p-6 wrap-break-word ${focusRing}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 id={`${id}-title`} className="min-w-0 text-label-title font-bold">
          {title}
        </h2>
        {badges.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {badges.map((badge) => (
              <li key={badge}>
                <Badge>{badge}</Badge>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="text-h2 text-accent">{price}</p>
      <div className="flex flex-1 flex-col gap-1 text-body-s text-secondary">{children}</div>
      <div className="mt-2">{action}</div>
    </GlassSurface>
  )
}

function ExtrasPage() {
  const { t } = useTranslation()
  const toast = useToast()
  const { updateBalance, updateUser } = useAuth()
  const { hash, key: locationKey } = useLocation()
  const [data, setData] = useState(null)
  const [status, setStatus] = useState('loading')
  const [reloadCount, setReloadCount] = useState(0)
  // 'ad' | 'pack' | 'theme' | null
  const [openModal, setOpenModal] = useState(null)
  const [isThemeBusy, setIsThemeBusy] = useState(false)
  const themeLockRef = useRef(false)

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

  // Opened by the balance in the header: show the DP pack once the cards are there.
  // locationKey: a click on the balance on this page scrolls to the card again.
  const hasCards = data !== null
  useEffect(() => {
    if (!hasCards || hash !== `#${PACK_ANCHOR}`) return
    const card = document.getElementById(PACK_ANCHOR)
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    card?.focus({ preventScroll: true })
    card?.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' })
  }, [hasCards, hash, locationKey])

  // Quiet reload after an ad limit error, so the card shows the next free time
  function reload() {
    setReloadCount((count) => count + 1)
  }

  const winter = data?.themes.find((theme) => theme.id === WINTER_THEME)
  const paidPack = data?.packs.find((pack) => pack.kind === 'paid')
  const adPack = data?.packs.find((pack) => pack.kind === 'ad')

  // Theme state from a theme endpoint: the page, the header balance and <html data-theme>
  function applyThemeResult(result) {
    setData((prev) => withThemes(prev, result))
    updateBalance(result.new_balance)
    updateUser({ active_theme: result.active_theme })
  }

  async function selectTheme(theme) {
    if (themeLockRef.current) return
    themeLockRef.current = true
    setIsThemeBusy(true)
    try {
      const { data: result } = await api.put('/api/extras/theme', { theme })
      applyThemeResult(result)
      toast.info(theme === WINTER_THEME ? t('extras.theme.enabled') : t('extras.theme.disabled'))
    } catch (error) {
      toast.error(t(getErrorKey(error, 'extras.theme.error')))
    } finally {
      themeLockRef.current = false
      setIsThemeBusy(false)
    }
  }

  function handleThemePaid(result) {
    setOpenModal(null)
    applyThemeResult(result)
    toast.success(t('extras.theme.bought'))
  }

  function handlePackPaid(result) {
    setOpenModal(null)
    updateBalance(result.new_balance)
    setData((prev) => ({ ...prev, balance: result.new_balance }))
    toast.success(t('extras.paid.done', { dp: formatDp(result.dp_amount) }))
  }

  function handleRewarded(result) {
    setOpenModal(null)
    updateBalance(result.new_balance)
    setData((prev) => ({ ...prev, balance: result.new_balance, ads: result.ads }))
    toast.success(t('extras.ad.done', { dp: formatDp(result.dp_amount) }))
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
  const winterPrice = formatEur(winter.price_eur)
  const packPrice = formatEur(paidPack.price_eur)
  const packDp = formatDp(paidPack.dp_amount)
  // Before the purchase it is a simulated offer; then Owned, or Active while it is on
  const winterBadges = [winter.active ? t('extras.active') : winter.owned ? t('extras.owned') : t('extras.simulated')]

  let winterAction
  if (!winter.owned) {
    winterAction = (
      <Button size="s" onClick={() => setOpenModal('theme')} aria-describedby="winter-title">
        {t('extras.buy')}
      </Button>
    )
  } else if (winter.active) {
    winterAction = (
      <Button size="s" variant="secondary" onClick={() => selectTheme(DEFAULT_THEME)} loading={isThemeBusy}>
        {t('extras.theme.turnOff')}
      </Button>
    )
  } else {
    winterAction = (
      <Button size="s" onClick={() => selectTheme(WINTER_THEME)} loading={isThemeBusy}>
        {t('extras.theme.turnOn')}
      </Button>
    )
  }

  return (
    <PageContainer title={t('extras.title')}>
      <p role="note" className="rounded-2xl bg-accent-soft px-4 py-3 text-body-s font-semibold text-primary">
        {t('extras.demo')}
      </p>
      <p className="mt-4 max-w-2xl text-body-m text-secondary">{t('extras.intro')}</p>

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
        <ExtraCard id="winter" title={t('extras.theme.title')} price={winterPrice} badges={winterBadges} action={winterAction}>
          <p>{t('extras.theme.text')}</p>
        </ExtraCard>

        <ExtraCard
          id="pack"
          anchor={PACK_ANCHOR}
          title={t('extras.paid.title', { dp: packDp, price: packPrice })}
          price={packPrice}
          badges={[t('extras.simulated')]}
          action={
            <Button size="s" onClick={() => setOpenModal('pack')} aria-describedby="pack-title">
              {t('extras.buy')}
            </Button>
          }
        >
          <p>{t('extras.paid.text')}</p>
        </ExtraCard>

        <ExtraCard
          id="ad"
          title={t('extras.ad.cardTitle', { dp: formatDp(adPack.dp_amount) })}
          price={t('extras.ad.free')}
          badges={[t('extras.simulated')]}
          action={
            <Button size="s" onClick={() => setOpenModal('ad')} disabled={ads.remaining === 0}>
              {t('extras.ad.watch')}
            </Button>
          }
        >
          <p>{t('extras.ad.cardText', { seconds: ads.min_seconds })}</p>
          <p className="font-bold text-primary">{t('extras.ad.left', { remaining: ads.remaining, limit: ads.daily_limit })}</p>
          {ads.remaining === 0 && ads.next_available_at && (
            <p>{t('extras.ad.nextAt', { time: formatLocalDateTime(ads.next_available_at) })}</p>
          )}
        </ExtraCard>
      </div>

      {openModal === 'theme' && (
        <CardPaymentModal
          priceEur={winter.price_eur}
          summary={t('extras.theme.summary', { price: winterPrice })}
          purchaseUrl={`/api/extras/themes/${WINTER_THEME}/purchase`}
          onClose={() => setOpenModal(null)}
          onPaid={handleThemePaid}
        />
      )}
      {openModal === 'pack' && (
        <CardPaymentModal
          priceEur={paidPack.price_eur}
          summary={t('extras.card.summary', { dp: packDp, price: packPrice })}
          purchaseUrl="/api/extras/packs/dp_pack_paid/purchase"
          onClose={() => setOpenModal(null)}
          onPaid={handlePackPaid}
        />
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
