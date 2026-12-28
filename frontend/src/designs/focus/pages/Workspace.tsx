import { useRef, useState } from 'react'
import { Link, Outlet, useMatch, useNavigate, useOutletContext } from 'react-router-dom'
import { useAuth } from '../../../hooks/useAuth'
import { useTasks } from '../../../hooks/useTasks'
import { useTaskActions } from '../../shared/useTaskActions'
import type { StageTask } from '../stage/useQueue'
import { useQueue } from '../stage/useQueue'

function useWorkspaceState() {
  const { tasks } = useTasks()
  const [writing, setWriting] = useState(false)
  return { queue: useQueue<StageTask>(tasks), actions: useTaskActions(), writing, setWriting }
}

type WorkspaceState = ReturnType<typeof useWorkspaceState> & { stopWriting: () => void }

/** What the signed-in screens share. It outlives them, so opening a task does not reset the queue. */
export const useWorkspace = () => useOutletContext<WorkspaceState>()

export default function Workspace() {
  const { user, isDemo, logout } = useAuth()
  const state = useWorkspaceState()
  const navigate = useNavigate()
  const onTask = useMatch('/tasks/:id')
  const writeButton = useRef<HTMLButtonElement>(null)
  const writing = state.writing && !onTask

  function stopWriting() {
    state.setWriting(false)
    requestAnimationFrame(() => writeButton.current?.focus())
  }

  return (
    <div className="screen">
      <header className={isDemo ? 'top top-sample' : 'top'}>
        <Link className="name" to="/dashboard" onClick={() => state.setWriting(false)}>
          Volunteer
        </Link>
        {isDemo ? <p className="top-note">Sample workspace, read-only</p> : <p className="top-note top-email">{user?.email}</p>}
        {!isDemo && !writing && (
          <button
            ref={writeButton}
            type="button"
            className="quiet"
            onClick={() => {
              state.setWriting(true)
              if (onTask) navigate('/dashboard')
            }}
          >
            New task
          </button>
        )}
        <button type="button" className="quiet" onClick={logout}>
          Sign out
        </button>
      </header>
      <main>
        <Outlet context={{ ...state, stopWriting } satisfies WorkspaceState} />
      </main>
    </div>
  )
}
