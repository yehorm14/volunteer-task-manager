import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { DEMO_ENABLED } from '../../services/api'

/** Opens the read-only sample workspace. Renders nothing unless the build enables it. */
export function SampleButton({ className }: { className: string }) {
  const { loginAsDemo } = useAuth()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!DEMO_ENABLED) return null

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

  return (
    <>
      <button type="button" className={className} disabled={busy} onClick={() => void open()}>
        {busy ? 'Opening the sample' : 'Try the sample workspace'}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  )
}
