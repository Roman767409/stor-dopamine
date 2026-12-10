// Two-thumb price slider (screenshot 03): two native range inputs over one track, so the
// keyboard (arrows, Page Up / Down, Home / End) and screen readers work as for any slider.
// value: [min, max] within [lowest, highest]; the thumbs cannot cross.
import { useTranslation } from 'react-i18next'
import { formatDp } from '../utils/format'

function PriceRange({ id, lowest, highest, step = 1, value, onChange }) {
  const { t } = useTranslation()
  const [from, to] = value
  const span = Math.max(highest - lowest, 1)
  const left = ((from - lowest) / span) * 100
  const right = ((to - lowest) / span) * 100

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span id={`${id}-label`} className="text-label-s text-secondary">
          {t('common.price')}
        </span>
        <span className="text-label-s font-semibold tabular-nums" aria-hidden="true">
          {formatDp(from)} — {formatDp(to)}
        </span>
      </div>
      <div className="price-range">
        <div className="price-range-track" />
        <div className="price-range-fill" style={{ left: `${left}%`, right: `${100 - right}%` }} />
        <input
          type="range"
          aria-label={t('shop.minPrice')}
          aria-valuetext={formatDp(from)}
          min={lowest}
          max={highest}
          step={step}
          value={from}
          onChange={(event) => onChange([Math.min(Number(event.target.value), to), to])}
        />
        <input
          type="range"
          aria-label={t('shop.maxPrice')}
          aria-valuetext={formatDp(to)}
          min={lowest}
          max={highest}
          step={step}
          value={to}
          onChange={(event) => onChange([from, Math.max(Number(event.target.value), from)])}
        />
      </div>
    </div>
  )
}

export default PriceRange
