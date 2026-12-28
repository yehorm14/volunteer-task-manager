import { render, screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import App from '../App'
import { AuthProvider } from '../context/AuthContext'
import { fakeToken } from './server'

/** Render the whole app at `path`, optionally already signed in. */
export function renderApp(path: string, { signedIn = true }: { signedIn?: boolean } = {}) {
  if (signedIn) localStorage.setItem('access_token', fakeToken())
  window.history.pushState({}, '', path)
  return render(
    <AuthProvider>
      <App />
    </AuthProvider>
  )
}

/** The number beside a list in the side menu, or null while it is not known. */
export function countOf(list: 'All tasks' | 'To do' | 'In progress' | 'Done'): number | null {
  const link = within(screen.getByRole('navigation', { name: 'Lists' })).getByRole('link', { name: new RegExp(`^${list}`) })
  const digits = link.textContent?.match(/\d+$/)
  return digits ? Number(digits[0]) : null
}

/** The row or card of one task. */
export function row(title: string): HTMLElement {
  return screen.getByRole('link', { name: title }).closest('li') as HTMLElement
}

export async function pickFromMenu(user: UserEvent, title: string, item: string) {
  await user.click(screen.getByRole('button', { name: `More for ${title}` }))
  await user.click(screen.getByRole('menuitem', { name: item }))
}

export async function deleteTask(user: UserEvent, title: string) {
  await pickFromMenu(user, title, 'Delete')
  await user.click(within(screen.getByRole('dialog', { name: 'Delete this task?' })).getByRole('button', { name: 'Delete' }))
}
