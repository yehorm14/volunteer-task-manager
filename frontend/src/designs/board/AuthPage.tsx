import { useId } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { MIN_PASSWORD_LENGTH, useAuthForm } from '../shared/useAuthForm'
import { SampleButton } from './SampleButton'

const COPY = {
  login: {
    field: 'on-in_progress',
    title: 'Sign in',
    submit: 'Sign in',
    submitting: 'Signing in',
    other: { question: 'New here?', to: '/register', label: 'Create an account' },
  },
  register: {
    field: 'on-pending',
    title: 'Start your wall',
    submit: 'Create account',
    submitting: 'Creating your account',
    other: { question: 'Already have an account?', to: '/login', label: 'Sign in' },
  },
}

/** One sheet on one field of the wall. */
export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const form = useAuthForm(mode)
  const location = useLocation()
  const id = useId()
  const copy = COPY[mode]

  if (form.redirectTo) return <Navigate to={form.redirectTo} replace />

  return (
    <main className={`auth ${copy.field}`}>
      <Link to="/" className="brand">
        Volunteer
      </Link>
      <h1>{copy.title}</h1>
      <div className="auth-sheet">
        <form onSubmit={form.onSubmit}>
          <label htmlFor={`${id}-email`}>Email</label>
          <input
            id={`${id}-email`}
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={(event) => form.setEmail(event.target.value)}
          />
          <label htmlFor={`${id}-password`}>Password</label>
          <input
            id={`${id}-password`}
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            required
            minLength={mode === 'register' ? MIN_PASSWORD_LENGTH : undefined}
            aria-describedby={mode === 'register' ? `${id}-hint` : undefined}
            value={form.password}
            onChange={(event) => form.setPassword(event.target.value)}
          />
          {mode === 'register' && <p id={`${id}-hint`}>At least {MIN_PASSWORD_LENGTH} characters.</p>}
          {form.error && (
            <p className="error" role="alert">
              {form.error}
            </p>
          )}
          <button type="submit" className="button button-ink" disabled={form.submitting}>
            {form.submitting ? copy.submitting : copy.submit}
          </button>
        </form>
        <p>
          {copy.other.question}{' '}
          <Link to={copy.other.to} state={location.state}>
            {copy.other.label}
          </Link>
        </p>
        <SampleButton className="text-button" />
      </div>
    </main>
  )
}
