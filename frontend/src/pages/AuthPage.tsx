import { useId } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { MIN_PASSWORD_LENGTH, useAuthForm } from '../hooks/useAuthForm'
import { SampleButton } from '../components/auth/SampleButton'

const COPY = {
  login: {
    title: 'Sign in',
    submit: 'Sign in',
    submitting: 'Signing in',
    other: { question: 'New here?', to: '/register', label: 'Create an account' },
  },
  register: {
    title: 'Create an account',
    submit: 'Create account',
    submitting: 'Creating your account',
    other: { question: 'Already have an account?', to: '/login', label: 'Sign in' },
  },
}

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const form = useAuthForm(mode)
  const location = useLocation()
  const id = useId()
  const copy = COPY[mode]

  if (form.redirectTo) return <Navigate to={form.redirectTo} replace />

  return (
    <main className="auth">
      <Link to="/" className="brand">
        Volunteer
      </Link>
      <h1>{copy.title}</h1>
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
        {mode === 'register' && (
          <p id={`${id}-hint`} className="hint">
            At least {MIN_PASSWORD_LENGTH} characters.
          </p>
        )}
        {form.error && (
          <p className="error" role="alert">
            {form.error}
          </p>
        )}
        <button type="submit" className="button button-main" disabled={form.submitting}>
          {form.submitting ? copy.submitting : copy.submit}
        </button>
      </form>
      <p>
        {copy.other.question}{' '}
        <Link to={copy.other.to} state={location.state}>
          {copy.other.label}
        </Link>
      </p>
      <SampleButton className="link-button" />
    </main>
  )
}
