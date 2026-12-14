// Log in / sign up (screenshots 21-25): a big glass card with a gradient picture on the left
// and the form on the right. Underline fields with labels, the eye in the password field,
// L buttons (log in / create account; Continue with Google is hidden, GOOGLE_AUTH_ENABLED),
// "Forgot password?" (hidden, PASSWORD_RESET_ENABLED) and the switch between the two modes.
// Errors sit under their fields; "Incorrect email or password" goes under the password and
// turns both lines red. Signing up needs the "nothing here is real" box.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import BrandLogo from '../components/BrandLogo'
import LanguageSwitcher from '../components/LanguageSwitcher'
import PasswordInput from '../components/PasswordInput'
import Button from '../components/ui/Button'
import Checkbox from '../components/ui/Checkbox'
import Spinner from '../components/ui/Spinner'
import { useAuth } from '../context/AuthContext'
import useTheme from '../hooks/useTheme'
import { getApiError, getErrorKey } from '../utils/apiErrors'
import { inputClass } from '../utils/styles'
import { DARK_MODE } from '../utils/theme'

// "Continue with Google" on both forms. Off: there is no Google sign-in behind the button yet;
// turn it on together with a real onClick.
const GOOGLE_AUTH_ENABLED = false

// "Forgot password?" on the log-in form. Off: password reset is not implemented (no page and no
// API for it); turn it on together with a real onClick.
const PASSWORD_RESET_ENABLED = false

// Picture of the card in the dark theme (docs/ASSETS.md); the real file size
const AUTH_DARK_IMAGE = { src: '/images/auth/auth-gradient-dark.webp', width: 1400, height: 933 }

const MIN_PASSWORD_LENGTH = 8
// Enough to catch typos like "kasia@"; the server checks the address properly
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// Server errors that belong to a field
const CREDENTIALS_ERROR = 'errors.INVALID_CREDENTIALS'
const EMAIL_TAKEN_ERROR = 'errors.EMAIL_ALREADY_EXISTS'

// Translation key for a failed login or registration.
// On registration VALIDATION_ERROR means the email or password breaks the server rules.
function authErrorKey(error, isLogin) {
  if (!isLogin && getApiError(error)?.code === 'VALIDATION_ERROR') return 'auth.registerInvalid'
  return getErrorKey(error)
}

function AuthPage() {
  const { t } = useTranslation()
  const { user, isLoading, login, register } = useAuth()
  // Dark theme: the designer's gradient photo; Light and Winter keep the CSS gradient
  const { theme } = useTheme()
  const navigate = useNavigate()

  const [mode, setMode] = useState('login') // 'login' or 'register'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [agreed, setAgreed] = useState(false)
  // Errors are translation keys, translated while rendering
  const [fieldErrors, setFieldErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const isLogin = mode === 'login'
  const submitLabel = isLogin ? t('common.logIn') : t('auth.createAccount')

  // The form is hidden while the saved session is checked
  if (isLoading) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        <Spinner />
      </main>
    )
  }

  // Already logged in: nothing to do on this page
  if (user) {
    return <Navigate to="/shop" replace />
  }

  function validate() {
    const errors = {}
    if (email.trim() === '') {
      errors.email = 'auth.emailRequired'
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      errors.email = 'auth.emailInvalid'
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      errors.password = 'auth.passwordTooShort'
    }
    if (!isLogin && !agreed) {
      errors.agreed = 'auth.confirmRequired'
    }
    return errors
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setServerError('')

    const errors = validate()
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setIsSubmitting(true)
    try {
      if (isLogin) {
        await login(email.trim(), password)
      } else {
        await register(email.trim(), password)
      }
      navigate('/shop', { replace: true })
    } catch (error) {
      setServerError(authErrorKey(error, isLogin))
      setIsSubmitting(false)
    }
  }

  function toggleMode() {
    setMode(isLogin ? 'register' : 'login')
    setServerError('')
    setFieldErrors({})
  }

  // Where each message goes: a taken email under the email, everything else under the password
  const emailError = fieldErrors.email
    ? t(fieldErrors.email)
    : serverError === EMAIL_TAKEN_ERROR
      ? t(serverError)
      : ''
  const passwordError = fieldErrors.password
    ? t(fieldErrors.password, { count: MIN_PASSWORD_LENGTH })
    : serverError && serverError !== EMAIL_TAKEN_ERROR
      ? t(serverError)
      : ''
  const badCredentials = serverError === CREDENTIALS_ERROR
  const emailInvalid = Boolean(emailError) || badCredentials
  const passwordInvalid = Boolean(fieldErrors.password) || badCredentials
  const linkClass =
    'rounded-sm font-semibold text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus'

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-8 sm:py-16">
      <div className="glass grid w-full max-w-[920px] gap-6 rounded-[32px] p-3 sm:p-4 lg:grid-cols-2 lg:p-5">
        {/* Decorative gradient picture; a short strip on phones and tablets */}
        <div className="auth-art h-24 rounded-3xl sm:h-32 lg:h-auto lg:min-h-[520px]" aria-hidden="true">
          {theme === DARK_MODE && (
            <img src={AUTH_DARK_IMAGE.src} width={AUTH_DARK_IMAGE.width} height={AUTH_DARK_IMAGE.height} alt="" loading="lazy" decoding="async" />
          )}
        </div>

        <div className="flex flex-col justify-center gap-8 px-3 pb-6 sm:px-8 lg:px-6 lg:py-8">
          {/* This page has no header: the logo leads home, the language is switched here */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link to="/" className="site-logo focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus">
              <BrandLogo className="h-8 sm:h-9" />
            </Link>
            <LanguageSwitcher />
          </div>

          <h1 className="text-h1">{isLogin ? t('auth.welcome') : t('auth.signUpTitle')}</h1>

          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
            <div className="flex flex-col">
              <label htmlFor="email" className={`field-label mb-1 ${emailInvalid ? 'is-invalid' : ''}`}>
                {t('auth.email')}
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={emailInvalid ? 'true' : undefined}
                aria-describedby={emailError ? 'email-error' : badCredentials ? 'password-error' : undefined}
                className={inputClass}
              />
              {emailError && (
                <p id="email-error" className="field-error mt-1.5">
                  {emailError}
                </p>
              )}
            </div>

            <div className="flex flex-col">
              <label htmlFor="password" className={`field-label mb-1 ${passwordInvalid ? 'is-invalid' : ''}`}>
                {t('auth.password')}
              </label>
              <PasswordInput
                id="password"
                required
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={passwordInvalid ? 'true' : undefined}
                aria-describedby={passwordError ? 'password-error' : undefined}
              />
              {passwordError && (
                <p id="password-error" role={serverError ? 'alert' : undefined} className="field-error mt-1.5">
                  {passwordError}
                </p>
              )}
              {PASSWORD_RESET_ENABLED && isLogin && (
                <button type="button" title={t('auth.googleComingSoon')} className={`mt-3 self-end text-label-s ${linkClass}`}>
                  {t('auth.forgotPassword')}
                </button>
              )}
            </div>

            {!isLogin && (
              <div className="flex flex-col">
                <Checkbox
                  label={t('auth.nothingReal')}
                  checked={agreed}
                  onChange={(event) => setAgreed(event.target.checked)}
                  aria-invalid={fieldErrors.agreed ? 'true' : undefined}
                  aria-describedby={fieldErrors.agreed ? 'agreed-error' : undefined}
                  className="text-body-s"
                />
                {fieldErrors.agreed && (
                  <p id="agreed-error" className="field-error mt-1.5 pl-[30px]">
                    {t(fieldErrors.agreed)}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-col gap-3">
              <Button type="submit" size="l" loading={isSubmitting}>
                {submitLabel}
              </Button>
              {GOOGLE_AUTH_ENABLED && (
                <Button variant="secondary" size="l" title={t('auth.googleComingSoon')}>
                  {t('auth.googleLogin')}
                </Button>
              )}
            </div>
          </form>

          <p className="text-center text-body-s text-secondary">
            {isLogin ? t('auth.noAccount') : t('auth.haveAccount')}{' '}
            <button type="button" onClick={toggleMode} className={linkClass}>
              {isLogin ? t('auth.signUp') : t('common.logIn')}
            </button>
          </p>
        </div>
      </div>
    </main>
  )
}

export default AuthPage
