// Small line icons of the analytics page (24x24 grid, a 1.5px line at 20px like components/ui/icons;
// stroke = currentColor). Always decorative: the meaning is in the text next to them.

const PATHS = {
  up: ['M5 15l7-7 7 7'],
  down: ['M5 9l7 7 7-7'],
  flat: ['M5 12h14'],
  trendUp: ['M3 17l6-6 4 4 8-8', 'M15 7h6v6'],
  trendDown: ['M3 7l6 6 4-4 8 8', 'M15 17h6v-6'],
  clock: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M12 7v5l3 2'],
  alert: ['M12 3l10 18H2L12 3z', 'M12 10v4', 'M12 17.5v.5'],
  star: ['M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9L12 3z'],
  pie: ['M12 3v9h9', 'M21 12a9 9 0 1 1-9-9'],
  receipt: ['M6 3h12v18l-3-2-3 2-3-2-3 2V3z', 'M9 8h6', 'M9 12h6'],
  info: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M12 11v6', 'M12 7.5v.5'],
  download: ['M12 4v11', 'M7 10l5 5 5-5', 'M5 20h14'],
  box: ['M3 7l9-4 9 4-9 4-9-4z', 'M3 7v10l9 4 9-4V7', 'M12 11v10'],
}

function AnalyticsIcon({ name, className = 'w-5 h-5' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
      focusable="false"
    >
      {(PATHS[name] ?? PATHS.info).map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}

export default AnalyticsIcon
