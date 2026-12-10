// Labeled form control (DESIGN.md, "Поля вводу"), with an optional hint and an error message
// 6px under the field. The error turns the label and the line (or the pill edge) red.
// variant "underline" (forms, default): label · value · 1px line.
// variant "pill" (search, tracking): glass pill, 44px high, with an optional leading `icon`.
// A textarea is a glass box with a radius of 16 (screenshot 36).
import { errorClass, inputClass, labelClass } from '../utils/styles'

function FormField({
  id,
  label,
  error,
  hint,
  as = 'input',
  variant = 'underline',
  icon = null,
  className = '',
  children,
  ...controlProps
}) {
  const Control = as
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ')
  const isPill = variant === 'pill'

  const control = (
    <Control
      id={id}
      aria-invalid={error ? 'true' : undefined}
      aria-describedby={describedBy || undefined}
      className={isPill ? undefined : as === 'textarea' ? 'field-area' : inputClass}
      {...controlProps}
    >
      {children}
    </Control>
  )

  return (
    <div className={`flex flex-col ${className}`}>
      <label htmlFor={id} className={`${labelClass} ${isPill ? 'mb-1.5' : 'mb-1'} ${error ? 'is-invalid' : ''}`}>
        {label}
      </label>
      {isPill ? (
        <div className="field-pill">
          {icon}
          {control}
        </div>
      ) : (
        control
      )}
      {hint && (
        <p id={hintId} className="mt-1.5 text-caption text-secondary">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className={`mt-1.5 ${errorClass}`}>
          {error}
        </p>
      )}
    </div>
  )
}

export default FormField
