import { DEMO_ENABLED } from '../../services/api'
import { useSampleWorkspace } from '../shared/useAuthForm'

/** Opens the read-only sample workspace. Renders nothing unless the build enables it. */
export function SampleButton({ className }: { className: string }) {
  const sample = useSampleWorkspace(DEMO_ENABLED)
  if (!sample.available) return null
  return (
    <>
      <button type="button" className={className} disabled={sample.busy} onClick={() => void sample.open()}>
        {sample.busy ? 'Opening the sample' : 'Open the sample'}
      </button>
      {sample.error && <p role="alert">{sample.error}</p>}
    </>
  )
}
