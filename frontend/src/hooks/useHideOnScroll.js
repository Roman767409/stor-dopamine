// State of a floating panel that hides while the page scrolls down and comes back on the way up.
// Returns [hidden, show]; `show` brings the panel back at once (e.g. on keyboard focus).
// A change of `resetKey` (another page, new content of the panel) shows it as well.
// On a page without scrolling there are no scroll events, so the panel just stays visible.
import { useCallback, useEffect, useState } from 'react'

// Smaller moves are ignored: a trembling finger must not make the panel blink
const THRESHOLD_PX = 8

// Scroll position without the rubber-band overshoot of iOS at both ends of the page
function scrollPosition() {
  const max = document.documentElement.scrollHeight - window.innerHeight
  return Math.min(Math.max(window.scrollY, 0), Math.max(max, 0))
}

export function useHideOnScroll(resetKey) {
  const [state, setState] = useState({ key: resetKey, hidden: false })
  if (state.key !== resetKey) setState({ key: resetKey, hidden: false })

  const setHidden = useCallback((hidden) => {
    setState((prev) => (prev.hidden === hidden ? prev : { ...prev, hidden }))
  }, [])

  useEffect(() => {
    let lastY = scrollPosition()
    let frame = 0

    function update() {
      frame = 0
      const y = scrollPosition()
      if (y > 0 && Math.abs(y - lastY) < THRESHOLD_PX) return
      setHidden(y > 0 && y > lastY)
      lastY = y
    }

    // At most one update per frame
    function handleScroll() {
      if (frame === 0) frame = requestAnimationFrame(update)
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', handleScroll)
      cancelAnimationFrame(frame)
    }
  }, [resetKey, setHidden])

  const show = useCallback(() => setHidden(false), [setHidden])
  return [state.hidden, show]
}
