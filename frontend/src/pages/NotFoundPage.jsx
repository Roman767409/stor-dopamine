// 404 screen for any unknown address (screenshot 55): a centered glass card with Display/404
// in the accent color, the title, the explanation and "Go to home".
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import PageContainer from '../components/PageContainer'
import Button from '../components/ui/Button'
import GlassSurface from '../components/ui/GlassSurface'

function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <PageContainer>
      <GlassSurface radius="2xl" className="mx-auto my-6 flex max-w-lg flex-col items-center gap-4 px-6 py-12 text-center sm:my-12 sm:px-12">
        <p className="text-display-404 text-accent" aria-hidden="true">
          404
        </p>
        <h1 className="text-h2">{t('notFound.title')}</h1>
        <p className="max-w-sm text-body-m text-secondary">{t('notFound.text')}</p>
        <Button as={Link} to="/" className="mt-2">
          {t('common.goHome')}
        </Button>
      </GlassSurface>
    </PageContainer>
  )
}

export default NotFoundPage
