// Short human-readable summary of an audit log entry for the admin "Logs" table.
// The raw details stay available as formatted JSON behind the "Show" button.
import { formatEur, formatLocalDate, formatNumber } from './format'

const SEPARATOR = ' · '

// Translation keys of product fields that PRODUCT_UPDATED can list as changed
const FIELD_KEYS = {
  title: 'admin.logs.summary.fields.title',
  description: 'admin.logs.summary.fields.description',
  title_i18n: 'admin.logs.summary.fields.title_i18n',
  description_i18n: 'admin.logs.summary.fields.description_i18n',
  price: 'admin.logs.summary.fields.price',
  cost_price: 'admin.logs.summary.fields.cost_price',
  category_id: 'admin.logs.summary.fields.category_id',
  image_url: 'admin.logs.summary.fields.image_url',
  is_active: 'admin.logs.summary.fields.is_active',
  seller: 'admin.logs.summary.fields.seller',
  specs: 'admin.logs.summary.fields.specs',
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

// Number or numeric string -> number; anything else -> null
function amount(value) {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

// Non-empty trimmed string or null
function text(value) {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null
}

// "old → new DP"; only the new value carries the currency suffix
function amountChange(oldValue, newValue, formatDp) {
  return `${formatNumber(oldValue)} → ${formatDp(newValue)}`
}

// Unknown (future) fields: "image_url" -> "image url"
function fieldName(field, t) {
  return FIELD_KEYS[field] ? t(FIELD_KEYS[field]) : field.replaceAll('_', ' ')
}

function orderCreated(details, t, formatDp) {
  const tracking = text(details.tracking_number)
  const parts = [
    tracking
      ? t('admin.logs.summary.order', { tracking })
      : t('admin.logs.summary.orderNoTracking'),
  ]
  const count = amount(details.items_count)
  if (count !== null) parts.push(t('admin.logs.summary.itemsCount', { count }))
  const total = amount(details.total_price)
  if (total !== null) parts.push(formatDp(total))
  return parts.join(SEPARATOR)
}

function productCreated(details, t, formatDp) {
  const title = text(details.title)
  const parts = [
    title
      ? t('admin.logs.summary.productCreated', { title })
      : t('admin.logs.summary.productCreatedNoTitle'),
  ]
  const price = amount(details.price)
  if (price !== null) parts.push(formatDp(price))
  return parts.join(SEPARATOR)
}

function productUpdated(details, t, formatDp) {
  const changes = isObject(details.changes) ? details.changes : {}
  // The title is only in the details when it was changed: show the new one
  const title = isObject(changes.title) ? text(changes.title.new) : null
  const parts = [
    title
      ? t('admin.logs.summary.productUpdated', { title })
      : t('admin.logs.summary.productUpdatedNoTitle'),
  ]
  const fields = Object.keys(changes).map((field) => {
    const change = changes[field]
    if ((field === 'price' || field === 'cost_price') && isObject(change)) {
      const oldPrice = amount(change.old)
      const newPrice = amount(change.new)
      if (oldPrice !== null && newPrice !== null) {
        return `${fieldName(field, t)} ${amountChange(oldPrice, newPrice, formatDp)}`
      }
    }
    return fieldName(field, t)
  })
  if (fields.length > 0) {
    parts.push(t('admin.logs.summary.changed', { fields: fields.join(', ') }))
  }
  return parts.join(SEPARATOR)
}

function productDeleted(details, t) {
  const title = text(details.title)
  return title
    ? t('admin.logs.summary.productDeactivated', { title })
    : t('admin.logs.summary.productDeactivatedNoTitle')
}

function balanceReset(details, t, formatDp) {
  const oldBalance = amount(details.old_balance)
  const newBalance = amount(details.new_balance)
  if (oldBalance === null || newBalance === null) return t('admin.logs.summary.balanceResetNoAmounts')
  return t('admin.logs.summary.balanceReset', {
    change: amountChange(oldBalance, newBalance, formatDp),
  })
}

// Extras amounts are exact decimal strings ("1000.00"); amount() reads them too.

// Translated theme name; an unknown (future) theme shows its id
function themeName(id, t) {
  const theme = text(id)
  if (!theme) return null
  const key = `extras.themes.${theme}`
  return t(key, { defaultValue: theme })
}

function formatEurSafe(value) {
  return value === null ? null : formatEur(value)
}

function dpPackPurchased(details, t, formatDp) {
  const dp = amount(details.dp_amount)
  const price = formatEurSafe(amount(details.price_eur))
  if (dp === null || price === null) return t('admin.logs.summary.dpPackPurchasedNoAmounts')
  return t('admin.logs.summary.dpPackPurchased', { dp: formatDp(dp), price })
}

function adRewardGranted(details, t, formatDp) {
  const dp = amount(details.dp_amount)
  return dp === null
    ? t('admin.logs.summary.adRewardNoAmount')
    : t('admin.logs.summary.adReward', { dp: formatDp(dp) })
}

// The theme is paid with the test card (price_eur); older entries were paid in DP (price_dp)
function themePurchased(details, t, formatDp) {
  const theme = themeName(details.theme, t)
  if (!theme) return t('admin.logs.summary.themePurchasedNoTheme')
  const eur = amount(details.price_eur)
  const dp = amount(details.price_dp)
  const price = eur !== null ? formatEur(eur) : dp !== null ? formatDp(dp) : null
  return price === null
    ? t('admin.logs.summary.themePurchasedNoPrice', { theme })
    : t('admin.logs.summary.themePurchased', { theme, price })
}

function themeChanged(details, t) {
  const from = themeName(details.from, t)
  const to = themeName(details.to, t)
  return from && to
    ? t('admin.logs.summary.themeChanged', { from, to })
    : t('admin.logs.summary.themeChangedNoNames')
}

// "2026-11-09" -> "9 Nov 2026" in the UI language; anything else is shown as it is
function isoDay(value) {
  const day = text(value)
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return day
  return formatLocalDate(`${day}T00:00:00Z`)
}

function analyticsExported(details, t) {
  const type = text(details.type)
  const typeName = type ? t(`admin.logs.summary.exportTypes.${type}`, { defaultValue: type }) : null
  const from = isoDay(details.from)
  const to = isoDay(details.to)
  const parts = [
    typeName
      ? t('admin.logs.summary.analyticsExported', { type: typeName })
      : t('admin.logs.summary.analyticsExportedNoType'),
  ]
  if (from && to) parts.push(`${from} – ${to}`)
  const rows = amount(details.rows)
  if (rows !== null) parts.push(t('admin.logs.summary.rows', { count: rows, value: formatNumber(rows) }))
  return parts.join(SEPARATOR)
}

const SUMMARIES = {
  ORDER_CREATED: orderCreated,
  PRODUCT_CREATED: productCreated,
  PRODUCT_UPDATED: productUpdated,
  PRODUCT_DELETED: productDeleted,
  BALANCE_RESET: balanceReset,
  DP_PACK_PURCHASED: dpPackPurchased,
  AD_REWARD_GRANTED: adRewardGranted,
  THEME_PURCHASED: themePurchased,
  THEME_CHANGED: themeChanged,
  ANALYTICS_EXPORTED: analyticsExported,
}

// entry: a log item from GET /api/admin/logs; t: i18next t(); formatDp: utils/format formatDp.
// Always returns a string in the UI language; missing or malformed details never throw.
export function summarizeLog(entry, t, formatDp) {
  const details = isObject(entry?.details) ? entry.details : null
  const summarize = SUMMARIES[entry?.action]
  if (summarize) return summarize(details ?? {}, t, formatDp)
  // Any other (e.g. future) action: no raw JSON in the row
  return entry?.details != null
    ? t('admin.logs.summary.detailsAvailable')
    : t('admin.logs.noDetails')
}
