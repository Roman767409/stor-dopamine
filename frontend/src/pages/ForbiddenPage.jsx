// 403 screen: shown when a logged-in user opens a page they have no access to.
// The same glass card as the 404 page (screenshot 55).
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import PageContainer from '../components/PageContainer'
import Button from '../components/ui/Button'
import GlassSurface from '../components/ui/GlassSurface'

function ForbiddenPage() {
  const { t } = useTranslation()
  return (
    <PageContainer>
      <GlassSurface radius="2xl" className="mx-auto my-6 flex max-w-lg flex-col items-center gap-4 px-6 py-12 text-center sm:my-12 sm:px-12">
        <p className="text-display-404 text-accent" aria-hidden="true">
          403
        </p>
        <h1 className="text-h2">{t('forbidden.title')}</h1>
        <p className="max-w-sm text-body-m text-secondary">{t('forbidden.text')}</p>
        <Button as={Link} to="/" className="mt-2">
          {t('common.goHome')}
        </Button>
      </GlassSurface>
    </PageContainer>
  )
}

export default ForbiddenPage
