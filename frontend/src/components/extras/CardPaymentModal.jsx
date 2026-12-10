// Simulated card payment (Extras): the paid DP pack and the winter theme.
// The card fields exist only in this component's state: they have no `name`, are
// never sent, stored or logged, and disappear when the dialog closes. Only the test
// card number is accepted, so nobody types a real card here. The backend receives
// just POST `purchaseUrl` with an Idempotency-Key and no body.
import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import api from '../../api'
import Modal from '../Modal'
import { getApiError, getErrorKey } from '../../utils/apiErrors'
import { formatEur } from '../../utils/format'
import { makeIdempotencyKey } from '../../utils/requestKey'
import { errorClass, inputClass, labelClass } from '../../utils/styles'
import Button from '../ui/Button'

const TEST_CARD = '4242 4242 4242 4242'
const TEST_CARD_DIGITS = TEST_CARD.replaceAll(' ', '')

const digitsOnly = (value) => value.replace(/\D/g, '')

// "4242424242" -> "4242 4242 42"
function formatCardNumber(value) {
  return digitsOnly(value)
    .slice(0, 16)
    .replace(/(\d{4})(?=\d)/g, '$1 ')
}

// "1230" -> "12/30"
function formatExpiry(value) {
  const digits = digitsOnly(value).slice(0, 4)
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits
}

// MM/YY of the current month or later
function isValidExpiry(value, now = new Date()) {
  const match = /^(\d{2})\/(\d{2})$/.exec(value)
  if (!match) return false
  const month = Number(match[1])
  const year = 2000 + Number(match[2])
  if (month < 1 || month > 12) return false
  return year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth() + 1)
}

// Translation keys of the field errors; empty object = valid
function validate({ number, expiry, cvc }) {
  const errors = {}
  if (digitsOnly(number) !== TEST_CARD_DIGITS) errors.number = 'extras.card.errors.testNumber'
  if (!isValidExpiry(expiry)) errors.expiry = 'extras.card.errors.expiry'
  if (!/^\d{3}$/.test(cvc)) errors.cvc = 'extras.card.errors.cvc'
  return errors
}

// priceEur: the amount to "pay"; summary: what is bought, e.g. "1,000 DP for €2.00";
// purchaseUrl: the purchase endpoint; onPaid(data) gets its response
function CardPaymentModal({ priceEur, summary, purchaseUrl, onClose, onPaid }) {
  const { t } = useTranslation()
  const ids = useId()
  const [fields, setFields] = useState({ number: '', expiry: '', cvc: '' })
  const [errors, setErrors] = useState({})
  const [submitErrorKey, setSubmitErrorKey] = useState('')
  const [isPaying, setIsPaying] = useState(false)
  const payLockRef = useRef(false)
  // One purchase per dialog: a retry after a network error reuses the key,
  // so nothing can be bought twice by accident
  const idempotencyKeyRef = useRef(null)

  const price = formatEur(priceEur)

  function update(field, value) {
    setFields((prev) => ({ ...prev, [field]: value }))
    setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (payLockRef.current) return
    const nextErrors = validate(fields)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    payLockRef.current = true
    setIsPaying(true)
    setSubmitErrorKey('')
    idempotencyKeyRef.current ??= makeIdempotencyKey()
    try {
      // No body: the card fields above are not part of the request
      const { data } = await api.post(purchaseUrl, null, {
        headers: { 'Idempotency-Key': idempotencyKeyRef.current },
      })
      onPaid(data)
    } catch (error) {
      // A definite answer from the server ends this purchase attempt
      if (getApiError(error)) idempotencyKeyRef.current = null
      setSubmitErrorKey(getErrorKey(error, 'extras.card.errors.failed'))
    } finally {
      payLockRef.current = false
      setIsPaying(false)
    }
  }

  const fieldIds = {
    number: `${ids}-number`,
    expiry: `${ids}-expiry`,
    cvc: `${ids}-cvc`,
  }

  function describedBy(field) {
    return [errors[field] ? `${fieldIds[field]}-error` : null, field === 'number' ? `${ids}-hint` : null]
      .filter(Boolean)
      .join(' ') || undefined
  }

  return (
    <Modal title={t('extras.card.title')} onClose={() => !isPaying && onClose()}>
      <div role="note" className="mb-4 rounded-2xl bg-accent-soft px-4 py-3 text-body-s font-semibold text-primary">
        {t('extras.card.banner')}
      </div>
      <p className="mb-5 text-label-l font-bold">{summary}</p>

      {/* autoComplete off and no names: the browser should not offer to save the card */}
      <form onSubmit={handleSubmit} noValidate autoComplete="off" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor={fieldIds.number} className={`${labelClass} ${errors.number ? 'is-invalid' : ''}`}>
            {t('extras.card.number')}
          </label>
          <input
            id={fieldIds.number}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder={TEST_CARD}
            value={fields.number}
            onChange={(event) => update('number', formatCardNumber(event.target.value))}
            aria-invalid={Boolean(errors.number)}
            aria-describedby={describedBy('number')}
            disabled={isPaying}
            className={inputClass}
          />
          <p id={`${ids}-hint`} className="mt-0.5 text-caption text-secondary">
            {t('extras.card.hint', { card: TEST_CARD })}
          </p>
          {errors.number && (
            <p id={`${fieldIds.number}-error`} className={errorClass}>
              {t(errors.number, { card: TEST_CARD })}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1 min-w-0">
            <label htmlFor={fieldIds.expiry} className={`${labelClass} ${errors.expiry ? 'is-invalid' : ''}`}>
              {t('extras.card.expiry')}
            </label>
            <input
              id={fieldIds.expiry}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="MM/YY"
              value={fields.expiry}
              onChange={(event) => update('expiry', formatExpiry(event.target.value))}
              aria-invalid={Boolean(errors.expiry)}
              aria-describedby={describedBy('expiry')}
              disabled={isPaying}
              className={inputClass}
            />
            {errors.expiry && (
              <p id={`${fieldIds.expiry}-error`} className={errorClass}>
                {t(errors.expiry)}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-1 min-w-0">
            <label htmlFor={fieldIds.cvc} className={`${labelClass} ${errors.cvc ? 'is-invalid' : ''}`}>
              {t('extras.card.cvc')}
            </label>
            <input
              id={fieldIds.cvc}
              type="password"
              inputMode="numeric"
              autoComplete="off"
              placeholder="123"
              value={fields.cvc}
              onChange={(event) => update('cvc', digitsOnly(event.target.value).slice(0, 3))}
              aria-invalid={Boolean(errors.cvc)}
              aria-describedby={describedBy('cvc')}
              disabled={isPaying}
              className={inputClass}
            />
            {errors.cvc && (
              <p id={`${fieldIds.cvc}-error`} className={errorClass}>
                {t(errors.cvc)}
              </p>
            )}
          </div>
        </div>

        {submitErrorKey && (
          <p role="alert" className={errorClass}>
            {t(submitErrorKey)}
          </p>
        )}

        <div className="mt-2 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={isPaying}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={isPaying}>
            {isPaying ? t('extras.card.paying') : t('extras.card.pay', { price })}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default CardPaymentModal
