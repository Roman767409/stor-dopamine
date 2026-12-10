// Admin modal form for adding or editing a product; the parent sends the request
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import FormField from './FormField'
import Modal from './Modal'
import { TRANSLATION_LANGUAGES, cleanTranslations } from '../utils/productTranslations'
import Button from './ui/Button'
import Checkbox from './ui/Checkbox'
import Dropdown from './ui/Dropdown'
import { errorClass } from '../utils/styles'

// Backend limits (app/schemas/admin_products.py)
const TITLE_MAX_LENGTH = 120
const IMAGE_URL_MAX_LENGTH = 500
const SELLER_MAX_LENGTH = 80
// Positive number with at most 10 integer digits and 2 decimals (Numeric(12, 2))
const PRICE_PATTERN = /^\d{1,10}(\.\d{1,2})?$/

// Translation keys of the language names shown in the "Translations" block
const LANGUAGE_NAME_KEYS = {
  en: 'admin.products.form.languages.en',
  pl: 'admin.products.form.languages.pl',
  uk: 'admin.products.form.languages.uk',
}

// Short names on the translation tabs
const TAB_LABELS = { en: 'EN', pl: 'PL', uk: 'UA' }

// Form values for { en, pl, uk } translations: every language present, '' when missing
function translationValues(translations) {
  return Object.fromEntries(
    TRANSLATION_LANGUAGES.map((language) => [language, translations?.[language] ?? ''])
  )
}

// categories: [{ id, name, slug }] from GET /api/categories;
// isSaving disables the buttons, serverError is shown above them
// serverError is already translated by the parent.
// The form edits the BASE title and description (as the admin API returns them)
// plus the optional translations title_i18n / description_i18n.
// The product specs are NOT part of the form and must never be sent from it: the API returns
// them in one language, and PATCH replaces the whole object, which would erase the translations.
function ProductFormModal({ product, categories, isSaving, serverError, onSave, onCancel }) {
  const { t } = useTranslation()
  const [values, setValues] = useState(() => ({
    title: product?.title ?? '',
    description: product?.description ?? '',
    category_id: String(product?.category?.id ?? categories[0]?.id ?? ''),
    price: product ? String(product.price) : '',
    // Optional purchase cost (admin-only, for the analytics); '' = unknown
    cost_price:
      product?.cost_price === null || product?.cost_price === undefined ? '' : String(product.cost_price),
    image_url: product?.image_url ?? '',
    seller: product?.seller ?? '',
    is_active: product?.is_active ?? true,
    title_i18n: translationValues(product?.title_i18n),
    description_i18n: translationValues(product?.description_i18n),
  }))
  // Field errors as [translationKey, options], translated while rendering
  const [errors, setErrors] = useState({})
  // Language shown in the Translations block
  const [tab, setTab] = useState(TRANSLATION_LANGUAGES[0])

  function update(name, value) {
    setValues((prev) => ({ ...prev, [name]: value }))
  }

  // field: 'title_i18n' or 'description_i18n'
  function updateTranslation(field, language, value) {
    setValues((prev) => ({ ...prev, [field]: { ...prev[field], [language]: value } }))
  }

  function validate() {
    const nextErrors = {}
    if (values.title.trim() === '') nextErrors.title = ['admin.products.form.titleRequired']
    else if (values.title.trim().length > TITLE_MAX_LENGTH) {
      nextErrors.title = ['admin.products.form.maxLength', { count: TITLE_MAX_LENGTH }]
    }
    // Translated titles are optional; a filled one has the same limit as the base title
    for (const language of TRANSLATION_LANGUAGES) {
      if (values.title_i18n[language].trim().length > TITLE_MAX_LENGTH) {
        nextErrors[`title_i18n.${language}`] = [
          'admin.products.form.maxLength',
          { count: TITLE_MAX_LENGTH },
        ]
      }
    }
    if (!values.category_id) nextErrors.category_id = ['admin.products.form.categoryRequired']
    const price = values.price.trim()
    if (!PRICE_PATTERN.test(price) || Number(price) <= 0) {
      nextErrors.price = ['admin.products.form.priceInvalid']
    }
    // Cost may be 0, never negative; empty means "unknown"
    const costPrice = values.cost_price.trim()
    if (costPrice && !PRICE_PATTERN.test(costPrice)) {
      nextErrors.cost_price = ['admin.products.form.costPriceInvalid']
    }
    const imageUrl = values.image_url.trim()
    if (imageUrl && !/^https?:\/\//.test(imageUrl)) {
      nextErrors.image_url = ['admin.products.form.urlInvalid']
    } else if (imageUrl.length > IMAGE_URL_MAX_LENGTH) {
      nextErrors.image_url = ['admin.products.form.maxLength', { count: IMAGE_URL_MAX_LENGTH }]
    }
    if (values.seller.trim().length > SELLER_MAX_LENGTH) {
      nextErrors.seller = ['admin.products.form.maxLength', { count: SELLER_MAX_LENGTH }]
    }
    return nextErrors
  }

  function handleSubmit(event) {
    event.preventDefault()
    const nextErrors = validate()
    setErrors(nextErrors)
    // A wrong translated title is on another tab: open it, so the message is seen
    const languageWithError = TRANSLATION_LANGUAGES.find((language) => nextErrors[`title_i18n.${language}`])
    if (languageWithError && !nextErrors[`title_i18n.${tab}`]) setTab(languageWithError)
    if (Object.keys(nextErrors).length > 0 || isSaving) return

    // Price goes as a string so the backend Decimal gets exactly what was typed
    onSave({
      title: values.title.trim(),
      description: values.description.trim(),
      category_id: Number(values.category_id),
      price: values.price.trim(),
      cost_price: values.cost_price.trim() || null,
      image_url: values.image_url.trim() || null,
      seller: values.seller.trim() || null,
      is_active: values.is_active,
      // Only the filled languages; null when there are none
      title_i18n: cleanTranslations(values.title_i18n),
      description_i18n: cleanTranslations(values.description_i18n),
    })
  }

  function errorText(name) {
    const error = errors[name]
    return error ? t(error[0], error[1]) : undefined
  }

  // Arrow keys move between the language tabs (WAI-ARIA tabs pattern)
  function handleTabKey(event) {
    const index = TRANSLATION_LANGUAGES.indexOf(tab)
    let next = null
    if (event.key === 'ArrowRight') next = (index + 1) % TRANSLATION_LANGUAGES.length
    else if (event.key === 'ArrowLeft') next = (index - 1 + TRANSLATION_LANGUAGES.length) % TRANSLATION_LANGUAGES.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = TRANSLATION_LANGUAGES.length - 1
    if (next === null) return
    event.preventDefault()
    setTab(TRANSLATION_LANGUAGES[next])
    document.getElementById(`product-tab-${TRANSLATION_LANGUAGES[next]}`)?.focus()
  }

  const tabName = t(LANGUAGE_NAME_KEYS[tab])

  return (
    <Modal title={product ? t('admin.products.form.editTitle') : t('admin.products.form.addTitle')} onClose={onCancel}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        <FormField
          id="product-title"
          label={t('admin.products.form.title')}
          value={values.title}
          error={errorText('title')}
          onChange={(event) => update('title', event.target.value)}
        />
        <FormField
          id="product-description"
          label={t('admin.products.form.description')}
          as="textarea"
          rows={3}
          value={values.description}
          onChange={(event) => update('description', event.target.value)}
        />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Dropdown
            id="product-category"
            label={t('admin.products.form.category')}
            value={values.category_id}
            options={categories.map((category) => ({ value: String(category.id), label: category.name }))}
            onChange={(value) => update('category_id', value)}
            error={errorText('category_id')}
          />
          <FormField
            id="product-price"
            label={t('admin.products.form.price')}
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={values.price}
            error={errorText('price')}
            onChange={(event) => update('price', event.target.value)}
          />
        </div>
        <FormField
          id="product-cost-price"
          label={t('admin.products.form.costPrice')}
          hint={t('admin.products.form.costPriceHint')}
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          value={values.cost_price}
          error={errorText('cost_price')}
          onChange={(event) => update('cost_price', event.target.value)}
        />
        <FormField
          id="product-image"
          label={t('admin.products.form.imageUrl')}
          type="url"
          placeholder="https://…"
          value={values.image_url}
          error={errorText('image_url')}
          onChange={(event) => update('image_url', event.target.value)}
        />
        <FormField
          id="product-seller"
          label={t('admin.products.form.seller')}
          value={values.seller}
          error={errorText('seller')}
          onChange={(event) => update('seller', event.target.value)}
        />
        <Checkbox
          label={t('admin.products.form.isActive')}
          checked={values.is_active}
          onChange={(event) => update('is_active', event.target.checked)}
          className="text-body-s"
        />

        <section aria-labelledby="product-translations-title" className="border-t border-input/35 pt-5">
          <h3 id="product-translations-title" className="text-label-title font-bold">
            {t('admin.products.form.translations')}
          </h3>
          <p className="mt-1 mb-4 text-caption text-secondary">{t('admin.products.form.translationsHint')}</p>

          <div role="tablist" aria-labelledby="product-translations-title" className="segmented mb-5">
            {TRANSLATION_LANGUAGES.map((language) => {
              const hasError = Boolean(errors[`title_i18n.${language}`])
              return (
                <button
                  key={language}
                  id={`product-tab-${language}`}
                  type="button"
                  role="tab"
                  aria-selected={tab === language}
                  aria-controls="product-translation-panel"
                  tabIndex={tab === language ? 0 : -1}
                  onClick={() => setTab(language)}
                  onKeyDown={handleTabKey}
                  lang={language}
                >
                  {TAB_LABELS[language]}
                  {hasError && (
                    <>
                      <span className="h-1.5 w-1.5 rounded-full bg-error" aria-hidden="true" />
                      <span className="sr-only">{t('admin.products.form.tabHasError')}</span>
                    </>
                  )}
                </button>
              )
            })}
          </div>

          <div
            id="product-translation-panel"
            role="tabpanel"
            aria-labelledby={`product-tab-${tab}`}
            className="flex flex-col gap-5"
          >
            <FormField
              key={`title-${tab}`}
              id={`product-title-${tab}`}
              lang={tab}
              label={t('admin.products.form.translationTitle', { language: tabName })}
              value={values.title_i18n[tab]}
              error={errorText(`title_i18n.${tab}`)}
              onChange={(event) => updateTranslation('title_i18n', tab, event.target.value)}
            />
            <FormField
              key={`description-${tab}`}
              id={`product-description-${tab}`}
              lang={tab}
              label={t('admin.products.form.translationDescription', { language: tabName })}
              as="textarea"
              rows={2}
              value={values.description_i18n[tab]}
              onChange={(event) => updateTranslation('description_i18n', tab, event.target.value)}
            />
          </div>
        </section>

        {serverError && (
          <p role="alert" className={errorClass}>
            {serverError}
          </p>
        )}

        <div className="mt-2 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onCancel} disabled={isSaving}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={isSaving}>
            {product ? t('admin.products.form.save') : t('admin.products.add')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default ProductFormModal
