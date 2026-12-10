// Checkbox in the design style: a native <input type="checkbox"> (keyboard, forms and screen
// readers work as usual) drawn as a 20px rounded square; checked = accent fill with a tick.
// Without `label`, pass aria-label or aria-labelledby.
import { useId } from 'react'

function Checkbox({ id, label, className = '', ...inputProps }) {
  const autoId = useId()
  const inputId = id ?? autoId
  const input = <input id={inputId} type="checkbox" className="checkbox" {...inputProps} />

  if (!label) return input
  return (
    <label
      htmlFor={inputId}
      className={`inline-flex items-center gap-2.5 text-body-m ${
        inputProps.disabled ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'
      } ${className}`}
    >
      {input}
      <span>{label}</span>
    </label>
  )
}

export default Checkbox
