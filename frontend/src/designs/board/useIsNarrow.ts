import { useSyncExternalStore } from 'react'

// Keep in step with the breakpoint in styles/*.css.
const query = typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 800px)') : null

function subscribe(onChange: () => void) {
  query?.addEventListener('change', onChange)
  return () => query?.removeEventListener('change', onChange)
}

/** One field fills the screen: there is nowhere to drag to, so sheets move by button. */
export const useIsNarrow = () => useSyncExternalStore(subscribe, () => query?.matches ?? false)
