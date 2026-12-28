import './storage'
import './mockApi'
import { StrictMode, useEffect, type ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, useNavigate } from 'react-router-dom'
import { AuthProvider } from '../../context/AuthContext'
import { useAuth } from '../../hooks/useAuth'

const SCREENS: Record<string, string> = {
  landing: '/',
  login: '/login',
  register: '/register',
  tasks: '/dashboard',
  task: '/tasks/5',
}

/** Lets the page around the preview jump to a screen: postMessage({ screen: 'tasks' }). */
function ScreenJumper() {
  const { login, logout, token } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    async function go(screen: unknown) {
      const path = typeof screen === 'string' ? SCREENS[screen] : undefined
      if (!path) return
      const needsSession = screen === 'tasks' || screen === 'task'
      if (needsSession && !token) {
        // Leave the sign-in page first: it would send the new session to the page asked for earlier.
        navigate('/')
        await login('you@example.com', 'preview')
      }
      if (!needsSession && token) logout()
      // After the redirects that a changed session triggers.
      setTimeout(() => navigate(path), 50)
    }
    const onMessage = (event: MessageEvent) => {
      if (event.source === window.parent) void go((event.data as { screen?: unknown } | null)?.screen)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  })

  // The page around the preview waits for this before asking for a screen.
  useEffect(() => window.parent.postMessage('ready', '*'), [])

  return null
}

export function mountPreview(Design: ComponentType) {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <MemoryRouter>
        <AuthProvider>
          <ScreenJumper />
          <Design />
        </AuthProvider>
      </MemoryRouter>
    </StrictMode>
  )
}
