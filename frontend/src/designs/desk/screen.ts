import { useEffect } from 'react'

/** True when the list and the task sit side by side. Matches the breakpoint in desk.css. */
export const isWide = () => window.matchMedia?.('(min-width: 60rem)').matches ?? true

export function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} | Volunteer Task Manager`
  }, [title])
}
