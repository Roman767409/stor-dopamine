// "About us" screen (screenshot 20): what DopamineStore is and how it works, and three glass
// cards with the key facts.
import { useTranslation } from 'react-i18next'
import PageContainer from '../components/PageContainer'
import GlassSurface from '../components/ui/GlassSurface'
import { formatDp, formatNumber } from '../utils/format'

// Must match STARTING_BALANCE in backend/app/core/constants.py
const STARTING_BALANCE = 100000

function AboutPage() {
  const { t } = useTranslation()
  const facts = [
    { value: formatNumber(STARTING_BALANCE), label: t('about.facts.points') },
    { value: '$0', label: t('about.facts.money') },
    { value: '∞', label: t('about.facts.dopamine') },
  ]

  return (
    <PageContainer title={t('about.title')}>
      <div className="flex max-w-xl flex-col gap-4 text-body-l text-secondary">
        <p>{t('about.p1')}</p>
        <p>{t('about.p2', { amount: formatDp(STARTING_BALANCE) })}</p>
        <p>{t('about.p3')}</p>
      </div>

      <ul className="mt-16 grid grid-cols-1 gap-6 sm:grid-cols-3">
        {facts.map((fact) => (
          <GlassSurface key={fact.label} as="li" className="flex flex-col gap-2 p-6 sm:p-8">
            <span className="text-section text-accent sm:text-h3 md:text-h2 lg:text-section">{fact.value}</span>
            <span className="text-body-m text-secondary">{fact.label}</span>
          </GlassSurface>
        ))}
      </ul>
    </PageContainer>
  )
}

export default AboutPage
