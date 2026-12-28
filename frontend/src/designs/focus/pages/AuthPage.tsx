import { Link, Navigate } from 'react-router-dom'
import { MIN_PASSWORD_LENGTH, useAuthForm } from '../../shared/useAuthForm'
import Pane from '../room/Pane'
import { useLight } from '../room/light'
import Notice from '../stage/Notice'
import SampleButton from './SampleButton'

const COPY = {
  login: {
    title: 'Sign in',
    button: 'Sign in',
    busy: 'Signing in',
    other: { text: 'New here?', to: '/register', link: 'Create an account' },
  },
  register: {
    title: 'Create your account',
    button: 'Create account',
    busy: 'Creating your account',
    other: { text: 'Already have one?', to: '/login', link: 'Sign in' },
  },
}

/** Sign in and register: the same pane, with two fields on it. */
export default function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const form = useAuthForm(mode)
  const copy = COPY[mode]
  const isNew = mode === 'register'
  useLight(0)

  if (form.redirectTo) return <Navigate to={form.redirectTo} replace />

  return (
    <div className="screen">
      <header className="top">
        <Link className="name" to="/">
          Volunteer
        </Link>
      </header>
      <main>
        <Pane labelledBy="auth-title">
          <div className="auth">
            <div>
              <h1 id="auth-title" className="title" data-size="l">
                {copy.title}
              </h1>
              <p className="auth-other">
                {copy.other.text} <Link to={copy.other.to}>{copy.other.link}</Link>
              </p>
            </div>
            <form onSubmit={(event) => void form.onSubmit(event)}>
              <label>
                Email
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={form.email}
                  onChange={(event) => form.setEmail(event.target.value)}
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  autoComplete={isNew ? 'new-password' : 'current-password'}
                  required
                  minLength={isNew ? MIN_PASSWORD_LENGTH : undefined}
                  aria-describedby={isNew ? 'password-hint' : undefined}
                  value={form.password}
                  onChange={(event) => form.setPassword(event.target.value)}
                />
              </label>
              {isNew && (
                <p id="password-hint" className="hint">
                  At least {MIN_PASSWORD_LENGTH} characters
                </p>
              )}
              {form.error && <Notice text={form.error} />}
              <div className="actions">
                <button type="submit" className="button" disabled={form.submitting}>
                  {form.submitting ? copy.busy : copy.button}
                </button>
                {!isNew && <SampleButton />}
              </div>
            </form>
          </div>
        </Pane>
      </main>
    </div>
  )
}
