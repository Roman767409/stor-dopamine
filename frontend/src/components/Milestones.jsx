// Milestones of the savings dashboard: a progress bar with a dot per goal.
//
// - Each dot sits on the axis of the bar at the point proportional to its amount. The bar is
//   inset by the dot radius, so the first and the last dot stay inside the card.
// - The label (amount and state) is centered under its dot, kept inside the card; when it would
//   touch the label before it, it moves right (while its dot stays under it) or to the next row,
//   joined to its dot with a thin line.
// - Reached goal: a jelly accent dot with a tick and a soft glow; not reached: a glass dot; the
//   next goal: a thin accent ring. When the block comes into view the bar fills up and the dots
//   light up as the fill passes them; with prefers-reduced-motion the final state is shown at once.
//
// The drawing is hidden from screen readers: the block is a progressbar and a visually hidden
// list repeats every goal with its state.
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatDp } from '../utils/format'
import { IconCheck } from './ui/icons'

const DOT = 28
// Space between two labels in a row, and between rows
const LABEL_GAP = 12
const ROW_GAP = 10
// First label row: under the dot
const LABEL_TOP = DOT + 10

function prefersReducedMotion() {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
}

function canAnimate() {
  return typeof window !== 'undefined' && 'IntersectionObserver' in window && !prefersReducedMotion()
}

// Places the labels left to right. centers: x of each dot; widths: of each label; width: of the
// block. Returns [{ left, row, align }] with align 'start' | 'center' | 'end' for the text.
function layoutLabels(centers, widths, width) {
  const rowEnds = []
  return centers.map((center, index) => {
    const labelWidth = Math.min(widths[index], width)
    const maxLeft = Math.max(0, width - labelWidth)
    const centered = center - labelWidth / 2
    const left = Math.min(Math.max(centered, 0), maxLeft)
    // A label pushed in from an edge lines its text up with that edge
    const align = centered < 0 ? 'start' : centered > maxLeft ? 'end' : 'center'

    for (let row = 0; ; row += 1) {
      const end = rowEnds[row] ?? -Infinity
      if (left >= end + LABEL_GAP) {
        rowEnds[row] = left + labelWidth
        return { left, row, align }
      }
      // Move right, as long as the label still starts at or before its dot
      const shifted = end + LABEL_GAP
      if (shifted <= center && shifted <= maxLeft) {
        rowEnds[row] = shifted + labelWidth
        return { left: shifted, row, align: 'start' }
      }
    }
  })
}

// total: saved amount; milestones: ascending goal amounts (the last one is the end of the bar)
function Milestones({ total, milestones }) {
  const { t } = useTranslation()
  const goal = milestones[milestones.length - 1]
  const target = Math.min(Math.max(total, 0), goal)
  const rootRef = useRef(null)
  const labelRefs = useRef([])
  // Width of the block, label sizes; null until measured
  const [geometry, setGeometry] = useState(null)
  // Amount the fill has reached; done = the animation is over (or skipped)
  const [animation, setAnimation] = useState(() => (canAnimate() ? { done: false, value: 0 } : { done: true, value: 0 }))
  const shown = animation.done ? target : animation.value

  // Measure the block and the labels (again on resize, language or amount change)
  useEffect(() => {
    const root = rootRef.current
    if (!root) return undefined
    const observer = new ResizeObserver(() => {
      const labels = labelRefs.current.filter(Boolean)
      setGeometry({
        width: root.clientWidth,
        widths: labelRefs.current.map((element) => element?.offsetWidth ?? 0),
        height: Math.max(0, ...labels.map((element) => element.offsetHeight)),
      })
    })
    observer.observe(root)
    labelRefs.current.forEach((element) => element && observer.observe(element))
    return () => observer.disconnect()
  }, [milestones.length])

  // Fill the bar once the block is in view (ease-out, longer for a longer way)
  useEffect(() => {
    const root = rootRef.current
    if (animation.done || !root) return undefined
    let frame = 0
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer.disconnect()
        const duration = 500 + 1100 * (target / goal)
        const start = performance.now()
        const step = (now) => {
          const progress = Math.min(1, (now - start) / duration)
          if (progress >= 1) {
            setAnimation({ done: true, value: target })
            return
          }
          setAnimation({ done: false, value: target * (1 - (1 - progress) ** 3) })
          frame = requestAnimationFrame(step)
        }
        frame = requestAnimationFrame(step)
      },
      { threshold: 0.4 }
    )
    observer.observe(root)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [animation.done, target, goal])

  const width = geometry?.width ?? 0
  const inner = Math.max(0, width - DOT)
  const centers = milestones.map((milestone) => DOT / 2 + inner * (milestone / goal))
  const layout = geometry ? layoutLabels(centers, geometry.widths, width) : null
  const rows = layout ? Math.max(...layout.map((item) => item.row)) + 1 : 1
  const rowHeight = (geometry?.height || 36) + ROW_GAP
  const height = LABEL_TOP + rows * rowHeight - ROW_GAP
  // The goal the savings are heading to now
  const nextIndex = milestones.findIndex((milestone) => total < milestone)

  function stateText(milestone) {
    return total >= milestone ? t('dashboard.reached') : t('dashboard.toGo', { amount: formatDp(milestone - total) })
  }

  return (
    <>
      <div
        ref={rootRef}
        className="milestones"
        style={{ height }}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={goal}
        aria-valuenow={target}
        aria-valuetext={`${formatDp(Math.max(total, 0))} / ${formatDp(goal)}`}
        aria-label={t('dashboard.progressTo', { amount: formatDp(goal) })}
      >
        <div className="milestones-track" aria-hidden="true">
          <div className="milestones-fill" style={{ width: `${(shown / goal) * 100}%` }} />
        </div>

        {milestones.map((milestone, index) => {
          const isLit = shown >= milestone
          const place = layout?.[index]
          const top = LABEL_TOP + (place?.row ?? 0) * rowHeight
          return (
            <div key={milestone} aria-hidden="true">
              <span
                className={`milestone-dot ${isLit ? 'is-reached' : ''} ${index === nextIndex ? 'is-next' : ''}`}
                style={{ left: centers[index] }}
              >
                <IconCheck />
              </span>
              {place && place.row > 0 && (
                <span className="milestone-leader" style={{ left: centers[index], top: DOT + 2, height: top - DOT - 4 }} />
              )}
              <div
                ref={(element) => {
                  labelRefs.current[index] = element
                }}
                className={`milestone-label ${
                  place?.align === 'start' ? 'items-start' : place?.align === 'end' ? 'items-end' : 'items-center'
                }`}
                style={{ left: place?.left ?? 0, top, visibility: place ? 'visible' : 'hidden' }}
              >
                <span className="text-label-s font-bold">{formatDp(milestone)}</span>
                <span className={`text-micro ${total >= milestone && isLit ? 'font-bold text-accent' : 'text-secondary'}`}>
                  {stateText(milestone)}
                </span>
              </div>
            </div>
          )
        })}
      </div>

      {/* The same goals as text for screen readers */}
      <ul className="sr-only">
        {milestones.map((milestone) => (
          <li key={milestone}>
            {formatDp(milestone)}: {stateText(milestone)}
          </li>
        ))}
      </ul>
    </>
  )
}

export default Milestones
