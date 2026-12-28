import { useSyncExternalStore } from 'react'

// Keep in step with the breakpoint in todo.css.
const query = typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 800px)') : null

function subscribe(onChange: () => void) {
  query?.addEventListener('change', onChange)
  return () => query?.removeEventListener('change', onChange)
}

/** Phones and small windows show the list only: three columns do not fit. */
export const useIsNarrow = () => useSyncExternalStore(subscribe, () => query?.matches ?? false)
