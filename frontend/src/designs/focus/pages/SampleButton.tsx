import { DEMO_ENABLED } from '../../../services/api'
import { useSampleWorkspace } from '../../shared/useAuthForm'
import Notice from '../stage/Notice'

/** Opens the read-only workspace. Renders nothing when the build has no sample workspace. */
export default function SampleButton() {
  const sample = useSampleWorkspace(DEMO_ENABLED)
  if (!sample.available) return null
  return (
    <>
      <button type="button" className="quiet" disabled={sample.busy} onClick={() => void sample.open()}>
        {sample.busy ? 'Opening' : 'Open the sample workspace'}
      </button>
      {sample.error && <Notice text={sample.error} />}
    </>
  )
}
