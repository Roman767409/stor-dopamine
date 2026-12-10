// Shared class sets for the pages. They point at the design-system classes (styles/ui.css),
// so every page that uses them gets the new look in all three themes.
// For new code prefer the components in components/ui (Button, IconButton, Dropdown ...).

// Visible keyboard focus for links and small controls (design: border/focus, 2px)
export const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus'

// Main action: accent ("jelly") button, size M
export const btnPrimary = 'btn btn-accent btn-m'

// Second action: glass button, size M (same height as the main one)
export const btnSecondary = 'btn btn-secondary btn-m'

// Small glass button, size S (tables, lists, "Remove")
export const btnSmall = 'btn btn-secondary btn-s'

// Underlined form field, its label and error text
export const inputClass = 'field-underline'
export const labelClass = 'field-label'
export const errorClass = 'field-error'

// Content card: glass surface, radius 24
export const cardClass = 'glass rounded-3xl p-4 md:p-6'
