import { useEffect, type RefObject } from 'react'

// Nothing has been lost before the first focus, so a fresh page load is left alone.
let focusUsed = false
document.addEventListener('focusin', () => {
  focusUsed = true
})

/** When a focused control leaves the page (its task, notice or screen is gone), focus the pane instead. */
export function useKeepFocus(inside: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (focusUsed && document.activeElement === document.body) {
      inside.current?.parentElement?.focus({ preventScroll: true })
    }
  })
}
