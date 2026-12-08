// Product specs as the API returns them: { code: text } or null. The backend does not keep
// the order of the keys (JSONB), so the order of the rows is defined here.

// Shown when a product does not have a value
export const NO_VALUE = '-'

// All codes used by backend/seed.py; each has a label under "specs.<code>" in the locale files
const SPEC_ORDER = [
  'screen',
  'cpu',
  'ram',
  'storage',
  'battery_hours',
  'weight_kg',
  'lens',
  'uv_protection',
  'frame_material',
  'weight_g',
  'bluetooth',
  'noise_cancelling',
  'battery_days',
  'gps',
  'heart_rate',
  'water_resistance',
  'switches',
  'backlight',
  'connection',
  'key_count',
  'laptop_size',
  'volume_l',
  'volume_ml',
  'heat_hours',
  'material',
  'water_resistant',
  'upper_material',
  'cushioning',
  'drop_mm',
  'fit',
  'fabric_weight_gsm',
  'power_w',
  'brightness_lm',
  'color_temp_k',
  'camera_mp',
  'battery_mah',
  'output_w',
  'ports',
  'compatibility',
  'length_m',
  'dimensions_cm',
  'diameter_cm',
  'thickness_mm',
  'sizes',
  'season',
  'max_load_kg',
  'capacity_persons',
  'temp_rating_c',
  'gears',
  'modes',
  'speeds',
  'leds',
  'pieces',
  'skin_type',
  'spf',
  'scent',
  'ingredients',
  'author',
  'pages',
  'cover',
  'language',
  'players',
  'age_min',
  'play_time_min',
  'resolution',
  'power_source',
  'pet_type',
  'flavour',
]

const ORDER_INDEX = new Map(SPEC_ORDER.map((code, index) => [code, index]))

// Known codes in the fixed order first, then the unknown ones alphabetically
function compareCodes(a, b) {
  const indexA = ORDER_INDEX.get(a) ?? SPEC_ORDER.length
  const indexB = ORDER_INDEX.get(b) ?? SPEC_ORDER.length
  if (indexA !== indexB) return indexA - indexB
  return a < b ? -1 : 1
}

// Every code that at least one of the products has, without duplicates, in display order
export function collectSpecCodes(products) {
  const codes = new Set(products.flatMap((product) => Object.keys(product.specs ?? {})))
  return [...codes].sort(compareCodes)
}

// Text of one spec, NO_VALUE when the product does not have it
export function specValue(product, code) {
  // hasOwn: codes come from other products, so an inherited property must not match
  return Object.hasOwn(product.specs ?? {}, code) ? product.specs[code] : NO_VALUE
}

// Row label; a code unknown to the locale files (added by an admin) is shown readable as is
export function specLabel(code, t) {
  return t(`specs.${code}`, { defaultValue: code.replaceAll('_', ' ') })
}
