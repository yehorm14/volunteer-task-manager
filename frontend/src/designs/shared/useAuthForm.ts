import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { describeError } from '../../utils/errors'

export const MIN_PASSWORD_LENGTH = 8

function registerError(err: unknown): string {
  const response = (err as { response?: { status?: number; data?: { detail?: unknown } } })?.response
  // 422 answers carry a list in `detail`, so show a fixed message instead.
  if (response?.status === 422) {
    return `Check your details. Passwords need at least ${MIN_PASSWORD_LENGTH} characters (72 bytes at most) and the email must be valid.`
  }
  return typeof response?.data?.detail === 'string'
    ? response.data.detail
    : 'Registration failed. Try a different email.'
}

/** Sign in or create an account. `redirectTo` is set once there is a session: render <Navigate>. */
export function useAuthForm(mode: 'login' | 'register') {
  const { login, register, token, isLoading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from =
    (mode === 'login' && (location.state as { from?: { pathname?: string } } | null)?.from?.pathname) || '/dashboard'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await (mode === 'login' ? login(email, password) : register(email, password))
      navigate(from, { replace: true })
    } catch (err) {
      setError(mode === 'login' ? describeError(err) : registerError(err))
    } finally {
      setSubmitting(false)
    }
  }

  return {
    email,
    setEmail,
    password,
    setPassword,
    error,
    submitting,
    onSubmit,
    redirectTo: !isLoading && token ? from : null,
  }
}

/** Open the read-only sample workspace. `available` is false unless the build enables it. */
export function useSampleWorkspace(available: boolean) {
  const { loginAsDemo } = useAuth()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function open() {
    setBusy(true)
    setError(null)
    try {
      await loginAsDemo()
      navigate('/dashboard', { replace: true })
    } catch {
      setError('The sample workspace is not available right now.')
    } finally {
      setBusy(false)
    }
  }

  return { available, open, busy, error }
}
