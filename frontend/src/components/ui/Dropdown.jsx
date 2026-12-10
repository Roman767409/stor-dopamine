// Drop-down select (DESIGN.md, "Випадаючі списки"): a glass pill trigger and a glass menu
// 8px under it; the chevron turns 180° while open; the selected row is the active pill.
//
// Accessibility: the WAI-ARIA "select-only combobox" pattern. Focus stays on the trigger
// (role="combobox"); the highlighted option is aria-activedescendant. Keys: Down / Up / Enter /
// Space open; in the list Down / Up / Home / End / PageDown / PageUp move, Enter / Space choose,
// Escape and Tab close, a letter jumps to the next option starting with it.
//
// options: [{ value, label, lang? }]. `label` is visible above the trigger unless `hideLabel`.
// `align="end"` lines the menu up with the right edge of the trigger.
// `error` shows the message under the trigger and marks it invalid.
// `icon` turns the trigger into a 36px glass icon button (header language menu); the label
// stays its accessible name and the chosen option is read as its value.
import { useEffect, useId, useRef, useState } from 'react'
import { IconChevronDown } from './icons'

const PAGE_STEP = 10

function Dropdown({
  id,
  label,
  hideLabel = false,
  value,
  options,
  onChange,
  placeholder = '',
  align = 'start',
  disabled = false,
  icon = null,
  error = '',
  className = '',
  triggerClassName = '',
  menuClassName = '',
}) {
  const autoId = useId()
  const baseId = id ?? autoId
  const labelId = `${baseId}-label`
  const listId = `${baseId}-list`
  const optionId = (index) => `${baseId}-option-${index}`

  const [isOpen, setIsOpen] = useState(false)
  const [highlighted, setHighlighted] = useState(-1)
  const rootRef = useRef(null)

  const selectedIndex = options.findIndex((option) => option.value === value)
  const selected = selectedIndex >= 0 ? options[selectedIndex] : null
  const lastIndex = options.length - 1

  function open(index) {
    setHighlighted(index ?? Math.max(selectedIndex, 0))
    setIsOpen(true)
  }

  function close() {
    setIsOpen(false)
  }

  function choose(index) {
    const option = options[index]
    if (option && option.value !== value) onChange?.(option.value)
    close()
  }

  // A click outside closes the menu
  useEffect(() => {
    if (!isOpen) return
    function handlePointerDown(event) {
      if (!rootRef.current?.contains(event.target)) setIsOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [isOpen])

  // The highlighted option stays in view while moving with the keyboard
  useEffect(() => {
    if (!isOpen || highlighted < 0) return
    document.getElementById(`${baseId}-option-${highlighted}`)?.scrollIntoView({ block: 'nearest' })
  }, [isOpen, highlighted, baseId])

  // Next option whose label starts with the typed letter, after the current one
  function findByLetter(letter, from) {
    const lower = letter.toLocaleLowerCase()
    for (let step = 1; step <= options.length; step += 1) {
      const index = (from + step) % options.length
      if (String(options[index].label).toLocaleLowerCase().startsWith(lower)) return index
    }
    return -1
  }

  function handleKeyDown(event) {
    const isLetter = event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey

    if (!isOpen) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault()
        open()
      } else if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault()
        open(event.key === 'Home' ? 0 : lastIndex)
      } else if (isLetter) {
        const index = findByLetter(event.key, Math.max(selectedIndex, 0))
        if (index >= 0) open(index)
      }
      return
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        setHighlighted((index) => Math.min(index + 1, lastIndex))
        break
      case 'ArrowUp':
        event.preventDefault()
        if (event.altKey) choose(highlighted)
        else setHighlighted((index) => Math.max(index - 1, 0))
        break
      case 'Home':
        event.preventDefault()
        setHighlighted(0)
        break
      case 'End':
        event.preventDefault()
        setHighlighted(lastIndex)
        break
      case 'PageDown':
        event.preventDefault()
        setHighlighted((index) => Math.min(index + PAGE_STEP, lastIndex))
        break
      case 'PageUp':
        event.preventDefault()
        setHighlighted((index) => Math.max(index - PAGE_STEP, 0))
        break
      case 'Enter':
      case ' ':
        event.preventDefault()
        choose(highlighted)
        break
      case 'Escape':
        event.preventDefault()
        // Only the menu closes, not a modal dialog around it
        event.stopPropagation()
        close()
        break
      case 'Tab':
        close()
        break
      default:
        if (isLetter) {
          const index = findByLetter(event.key, highlighted)
          if (index >= 0) setHighlighted(index)
        }
    }
  }

  return (
    // h-fit: in a grid row the root must not stretch, the menu is placed under the trigger
    <div ref={rootRef} className={`relative h-fit ${className}`}>
      {label && (
        <span id={labelId} className={hideLabel ? 'sr-only' : `field-label mb-1.5 block ${error ? 'is-invalid' : ''}`}>
          {label}
        </span>
      )}
      <button
        type="button"
        id={`${baseId}-trigger`}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-labelledby={label ? labelId : undefined}
        aria-activedescendant={isOpen && highlighted >= 0 ? optionId(highlighted) : undefined}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? `${baseId}-error` : undefined}
        disabled={disabled}
        onClick={() => (isOpen ? close() : open())}
        onKeyDown={handleKeyDown}
        className={`${icon ? 'icon-btn' : 'field-pill'} cursor-pointer ${error && !icon ? 'is-invalid' : ''} ${triggerClassName}`}
      >
        {icon ? (
          <>
            {icon}
            <span className="sr-only">{selected ? selected.label : placeholder}</span>
          </>
        ) : (
          <>
            <span className={`min-w-0 truncate ${selected ? '' : 'text-secondary'}`}>
              {selected ? selected.label : placeholder}
            </span>
            <IconChevronDown className="dropdown-chevron" />
          </>
        )}
      </button>
      {error && (
        <p id={`${baseId}-error`} className="field-error mt-1.5 px-5">
          {error}
        </p>
      )}
      {isOpen && (
        <div
          className={`menu glass glass-overlay ${align === 'end' ? 'right-0' : 'left-0'} ${
            icon ? 'min-w-44' : ''
          } ${menuClassName}`}
        >
          <ul id={listId} role="listbox" aria-labelledby={label ? labelId : undefined} tabIndex={-1} className="menu-list">
            {options.map((option, index) => (
              <li
                key={option.value}
                id={optionId(index)}
                lang={option.lang}
                role="option"
                aria-selected={index === selectedIndex}
                className={`menu-item ${index === highlighted ? 'is-highlighted' : ''}`}
                onMouseEnter={() => setHighlighted(index)}
                // Keeps the focus on the trigger
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(index)}
              >
                {option.label}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export default Dropdown
