import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { MIN_PASSWORD_LENGTH, useAuthForm } from '../shared/useAuthForm'
import SampleWorkspace from './SampleWorkspace'
import { useTitle } from './screen'

const COPY = {
  login: {
    title: 'Sign in',
    lead: 'Your tasks are where you left them.',
    submit: 'Sign in',
    busy: 'Signing in',
    other: { question: 'No account yet?', to: '/register', label: 'Create an account' },
  },
  register: {
    title: 'Create your account',
    lead: 'An email address and a password. Then write your first note.',
    submit: 'Create account',
    busy: 'Creating your account',
    other: { question: 'Already have an account?', to: '/login', label: 'Sign in' },
  },
}

export default function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { isDemo } = useAuth()
  const { email, setEmail, password, setPassword, error, submitting, onSubmit, redirectTo } = useAuthForm(mode)
  const copy = COPY[mode]
  const isRegister = mode === 'register'
  useTitle(copy.title)

  // Someone looking round the sample workspace may still create an account of their own.
  if (redirectTo && !isDemo) return <Navigate to={redirectTo} replace />

  return (
    <main className="desk desk-auth desk-split">
      <div className="desk-left">
        <header className="desk-bar">
          <Link className="desk-brand" to="/">
            Volunteer
          </Link>
        </header>
        <h1 className="desk-display">{copy.title}</h1>
        <p className="desk-lead">{copy.lead}</p>
      </div>

      <div className="desk-right">
        <form className="desk-form" onSubmit={onSubmit}>
          <label htmlFor="desk-email">Email</label>
          <input
            id="desk-email"
            className="desk-input"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <label htmlFor="desk-password">Password</label>
          <input
            id="desk-password"
            className="desk-input"
            type="password"
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            required
            minLength={isRegister ? MIN_PASSWORD_LENGTH : undefined}
            aria-describedby={isRegister ? 'desk-password-hint' : undefined}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {isRegister && (
            <p id="desk-password-hint" className="desk-small">
              At least {MIN_PASSWORD_LENGTH} characters.
            </p>
          )}
          {error && (
            <p role="alert" className="desk-error">
              {error}
            </p>
          )}
          <button type="submit" className="desk-button" disabled={submitting}>
            {submitting ? copy.busy : copy.submit}
          </button>
        </form>
        <div className="desk-other">
          <p>
            {copy.other.question} <Link to={copy.other.to}>{copy.other.label}</Link>
          </p>
          {!isDemo && <SampleWorkspace />}
        </div>
      </div>
    </main>
  )
}
