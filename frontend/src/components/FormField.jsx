// Labeled form control in the AuthPage style (underlined), with an optional hint and an
// error message below
import { errorClass, inputClass, labelClass } from '../utils/styles'

function FormField({ id, label, error, hint, as = 'input', className = '', children, ...controlProps }) {
  const Control = as
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ')

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <Control
        id={id}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy || undefined}
        className={inputClass}
        {...controlProps}
      >
        {children}
      </Control>
      {hint && (
        <p id={hintId} className="text-xs text-gray-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className={errorClass}>
          {error}
        </p>
      )}
    </div>
  )
}

export default FormField
