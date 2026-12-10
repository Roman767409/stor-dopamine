// [ref, revealed]: `revealed` turns true once the element comes into view, for a one-time
// entrance animation. With prefers-reduced-motion (or without IntersectionObserver) it is
// true from the start, so nothing moves.
import { useEffect, useRef, useState } from 'react'

function skipsAnimation() {
  if (typeof window === 'undefined') return true
  return !('IntersectionObserver' in window) || Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
}

export default function useReveal(threshold = 0.3) {
  const ref = useRef(null)
  const [revealed, setRevealed] = useState(skipsAnimation)

  useEffect(() => {
    const element = ref.current
    if (revealed || !element) return undefined
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect()
          setRevealed(true)
        }
      },
      { threshold }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [revealed, threshold])

  return [ref, revealed]
}
