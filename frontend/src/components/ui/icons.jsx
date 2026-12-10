// Line icons for the design system: 20px, 1.5px line with round ends (DESIGN.md, "Іконки").
// Drawn on a 24-unit grid, so stroke-width 1.8 renders as 1.5px at 20px.
// Decorative by default (aria-hidden); the control around an icon carries the label.

function Icon({ size = 20, className = '', children, ...props }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
      {...props}
    >
      {children}
    </svg>
  )
}

export function IconEye(props) {
  return (
    <Icon {...props}>
      <path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </Icon>
  )
}

// Closed eye: the password is hidden
export function IconEyeClosed(props) {
  return (
    <Icon {...props}>
      <path d="M3 10c2.2 3 5.3 4.5 9 4.5s6.8-1.5 9-4.5" />
      <path d="M5.6 13l-1.8 2.3M9.4 14.3l-.8 2.8M14.6 14.3l.8 2.8M18.4 13l1.8 2.3" />
    </Icon>
  )
}

export function IconChevronDown(props) {
  return (
    <Icon {...props}>
      <path d="M6 9l6 6 6-6" />
    </Icon>
  )
}

export function IconCheck(props) {
  return (
    <Icon {...props}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </Icon>
  )
}

export function IconClose(props) {
  return (
    <Icon {...props}>
      <path d="M6 6l12 12M18 6L6 18" />
    </Icon>
  )
}

export function IconInfo(props) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5M12 7.5v.01" />
    </Icon>
  )
}

export function IconAlert(props) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5V13M12 16.5v.01" />
    </Icon>
  )
}

export function IconSearch(props) {
  return (
    <Icon {...props}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </Icon>
  )
}

export function IconHeart(props) {
  return (
    <Icon {...props}>
      <path d="M12 20s-7.5-4.6-8.9-9.4C2.2 7.4 4.3 4.5 7.4 4.5c2 0 3.6 1.1 4.6 2.7 1-1.6 2.6-2.7 4.6-2.7 3.1 0 5.2 2.9 4.3 6.1C19.5 15.4 12 20 12 20z" />
    </Icon>
  )
}

export function IconCart(props) {
  return (
    <Icon {...props}>
      <path d="M3 4h2.2l2.1 10.2a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.5L20.5 8H6.1" />
      <circle cx="9.5" cy="19.5" r="1.2" />
      <circle cx="17" cy="19.5" r="1.2" />
    </Icon>
  )
}

export function IconUser(props) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20.5c.8-3.6 3.8-6 7.5-6s6.7 2.4 7.5 6" />
    </Icon>
  )
}

// Language
export function IconGlobe(props) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
    </Icon>
  )
}

// Comparison (scales)
export function IconCompare(props) {
  return (
    <Icon {...props}>
      <path d="M12 4v16M8.5 20h7M5 7h14" />
      <path d="M5 7l-2.5 6.5a2.5 2.5 0 0 0 5 0L5 7zM19 7l-2.5 6.5a2.5 2.5 0 0 0 5 0L19 7z" />
    </Icon>
  )
}

// Chat (DopaBot launcher)
export function IconChat(props) {
  return (
    <Icon {...props}>
      <path d="M20.5 11.5c0 4.1-3.8 7.5-8.5 7.5-1.2 0-2.3-.2-3.3-.6L4 20l1.2-3.6C4.1 15 3.5 13.3 3.5 11.5 3.5 7.4 7.3 4 12 4s8.5 3.4 8.5 7.5z" />
      <path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01" />
    </Icon>
  )
}

// Burger (phone menu)
export function IconMenu(props) {
  return (
    <Icon {...props}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </Icon>
  )
}

export function IconChevronRight(props) {
  return (
    <Icon {...props}>
      <path d="M9.5 6l6 6-6 6" />
    </Icon>
  )
}

export function IconChevronLeft(props) {
  return (
    <Icon {...props}>
      <path d="M14.5 6l-6 6 6 6" />
    </Icon>
  )
}

// Sort (arrows up and down)
export function IconSort(props) {
  return (
    <Icon {...props}>
      <path d="M8 4v16M4.5 7.5L8 4l3.5 3.5M16 20V4M12.5 16.5L16 20l3.5-3.5" />
    </Icon>
  )
}

// Filters (sliders)
export function IconFilters(props) {
  return (
    <Icon {...props}>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </Icon>
  )
}

export function IconMinus(props) {
  return (
    <Icon {...props}>
      <path d="M6 12h12" />
    </Icon>
  )
}

export function IconPlus(props) {
  return (
    <Icon {...props}>
      <path d="M12 6v12M6 12h12" />
    </Icon>
  )
}

export function IconPackage(props) {
  return (
    <Icon {...props}>
      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
      <path d="M4 7.5l8 4.5 8-4.5M12 12v9M8 5.3l8 4.4" />
    </Icon>
  )
}

export function IconSnowflake(props) {
  return (
    <Icon {...props}>
      <path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5" />
      <path d="M9.5 4l2.5 2 2.5-2M9.5 20l2.5-2 2.5 2M4.2 10.3l3-.5-1-3M19.8 13.7l-3 .5 1 3M4.2 13.7l3 .5-1 3M19.8 10.3l-3-.5 1-3" />
    </Icon>
  )
}

// Four tiles ("All categories")
export function IconGrid(props) {
  return (
    <Icon {...props}>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.8" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8" />
    </Icon>
  )
}

// Calendar (date fields)
export function IconCalendar(props) {
  return (
    <Icon {...props}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </Icon>
  )
}

// Play (the simulated ad)
export function IconPlay(props) {
  return (
    <Icon {...props}>
      <path d="M8.5 5.5v13l10-6.5-10-6.5z" />
    </Icon>
  )
}

export function IconSun(props) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </Icon>
  )
}

export function IconMoon(props) {
  return (
    <Icon {...props}>
      <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
    </Icon>
  )
}

// Line drawings for the catalog categories (by slug from /api/categories); an unknown
// category gets a tag. Used where a product or a category has no photo.
const CATEGORY_PATHS = {
  accessories: (
    <>
      <circle cx="12" cy="12" r="5" />
      <path d="M9 7.5L10 3h4l1 4.5M9 16.5l1 4.5h4l1-4.5M12 10v2l1.5 1" />
    </>
  ),
  'beauty-health': (
    <>
      <path d="M9 9h6v11a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1V9z" />
      <path d="M10 9V6.5L14 3v6M9 14h6" />
    </>
  ),
  'books-games': (
    <>
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H12v16H5.5A1.5 1.5 0 0 1 4 18.5v-13zM20 5.5A1.5 1.5 0 0 0 18.5 4H12v16h6.5a1.5 1.5 0 0 0 1.5-1.5v-13z" />
    </>
  ),
  clothing: <path d="M9 3.5L4 6l1.5 4.5 2.5-1V20.5h8V9.5l2.5 1L20 6l-5-2.5c-.5 1.5-1.6 2.5-3 2.5s-2.5-1-3-2.5z" />,
  electronics: (
    <>
      <rect x="3" y="4.5" width="18" height="12" rx="2" />
      <path d="M8.5 20h7M12 16.5V20" />
    </>
  ),
  home: (
    <>
      <path d="M3.5 11L12 4l8.5 7" />
      <path d="M5.5 9.5V20h13V9.5M10 20v-5.5h4V20" />
    </>
  ),
  'kids-toys': (
    <>
      <circle cx="12" cy="13" r="6" />
      <circle cx="7" cy="6.5" r="2.2" />
      <circle cx="17" cy="6.5" r="2.2" />
      <path d="M10 12.5h.01M14 12.5h.01M10.5 15.5c.9.7 2.1.7 3 0" />
    </>
  ),
  pets: (
    <>
      <path d="M12 12.5c-2.8 0-5 2.6-5 4.8 0 1.5 1.2 2.2 2.5 2.2 1 0 1.5-.5 2.5-.5s1.5.5 2.5.5c1.3 0 2.5-.7 2.5-2.2 0-2.2-2.2-4.8-5-4.8z" />
      <circle cx="6" cy="10" r="1.6" />
      <circle cx="9.5" cy="6.5" r="1.6" />
      <circle cx="14.5" cy="6.5" r="1.6" />
      <circle cx="18" cy="10" r="1.6" />
    </>
  ),
  'phones-tablets': (
    <>
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
      <path d="M11 18.5h2" />
    </>
  ),
  'sport-outdoor': (
    <>
      <path d="M8 12h8" />
      <rect x="4.5" y="7" width="3.5" height="10" rx="1.2" />
      <rect x="16" y="7" width="3.5" height="10" rx="1.2" />
      <path d="M2.5 10v4M21.5 10v4" />
    </>
  ),
}

const TAG_PATH = (
  <>
    <path d="M3.5 12.3V4.5a1 1 0 0 1 1-1h7.8l8.2 8.2a1.5 1.5 0 0 1 0 2.1l-6.6 6.6a1.5 1.5 0 0 1-2.1 0l-8.3-8.1z" />
    <path d="M8 8h.01" />
  </>
)

export function CategoryIcon({ slug, ...props }) {
  return <Icon {...props}>{CATEGORY_PATHS[slug] ?? TAG_PATH}</Icon>
}
