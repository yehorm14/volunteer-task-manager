import { DEMO_ENABLED } from '../../services/api'
import { useSampleWorkspace } from '../shared/useAuthForm'

/** Opens the read-only workspace. Renders nothing unless the build turns it on. */
export default function SampleWorkspace() {
  const { available, open, busy, error } = useSampleWorkspace(DEMO_ENABLED)
  if (!available) return null
  return (
    <div>
      <button type="button" className="desk-link" disabled={busy} onClick={open}>
        {busy ? 'Opening the sample workspace' : 'Open the sample workspace'}
      </button>
      {error && (
        <p role="alert" className="desk-error">
          {error}
        </p>
      )}
    </div>
  )
}
