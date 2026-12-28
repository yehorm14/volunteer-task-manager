import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { useTasks } from '../../hooks/useTasks'
import type { TaskCreate } from '../../types'
import { useTaskActions } from '../shared/useTaskActions'
import NewTask from './NewTask'
import NotesBox from './NotesBox'
import OpenTask from './OpenTask'
import TaskList from './TaskList'
import { isWide, useTitle } from './screen'
import { groupByStatus, type TaskWords } from './taskWords'

/** What the last action asks the next screen to do. */
interface Arrival {
  /** Open the task at the top of the loaded tasks: the one just typed in. */
  newest?: boolean
  madeFromNotes?: boolean
  focus?: 'list' | 'task'
}

const NEW = 'new'
const EMPTY: TaskWords = { title: '', description: '' }

/** Which task the right pane shows. Without an address it keeps the last one, or takes the top row. */
function useOpenId(arrival: Arrival): number | null {
  const { id } = useParams()
  const { tasks } = useTasks()
  const [last, setLast] = useState<number | null>(null)

  let openId: number | null
  if (id !== undefined) openId = /^\d+$/.test(id) ? Number(id) : 0
  else if (arrival.newest) openId = tasks[0]?.id ?? null
  else if (tasks.some((task) => task.id === last)) openId = last
  else openId = groupByStatus(tasks).flatMap((group) => group.tasks)[0]?.id ?? null

  useEffect(() => setLast(openId), [openId])
  return openId
}

export default function Workspace() {
  const { isDemo, logout } = useAuth()
  const { tasks, isLoading, error, fetchTasks, hasMore, isLoadingMore, loadMore, loadMoreError } = useTasks()
  const { counts, total, create, creating, createError, clearCreateError, remove, actionError, dismissActionError } =
    useTaskActions()
  const [drafts, setDrafts] = useState<Record<string, TaskWords | undefined>>({})
  const navigate = useNavigate()
  const location = useLocation()
  const [search] = useSearchParams()
  const arrival = (location.state as Arrival | null) ?? {}
  const openId = useOpenId(arrival)
  const isNew = !isDemo && location.pathname === '/dashboard' && search.has(NEW)
  // On a phone the address decides which of the two panes is the screen.
  const view = isNew || location.pathname !== '/dashboard' ? 'task' : 'list'

  const left = useRef<HTMLDivElement>(null)
  const right = useRef<HTMLElement>(null)
  const arrivedAt = useRef(location.key)
  useTitle('Your tasks')

  useEffect(() => {
    if (arrivedAt.current === location.key) return
    arrivedAt.current = location.key
    const focus = arrival.focus ?? (isWide() ? undefined : view)
    if (view === 'task') document.documentElement.scrollTop = 0
    if (isNew || !focus) return
    if (focus === 'task') right.current?.focus({ preventScroll: true })
    else {
      const row = left.current?.querySelector<HTMLElement>('.desk-row[tabindex="0"]')
      const target = row ?? left.current?.querySelector('textarea')
      target?.focus()
    }
  }, [location.key, arrival.focus, view, isNew])

  const setDraft = (key: string | number, words: TaskWords | undefined) =>
    setDrafts((all) => ({ ...all, [key]: words }))
  const go = (to: string, state: Arrival = {}) => navigate(to, { state })

  function typeInstead(notes: string) {
    clearCreateError()
    if (notes.trim() && !drafts[NEW]) setDraft(NEW, { title: '', description: notes })
    go(`/dashboard?${NEW}`)
  }

  async function createTyped(data: TaskCreate) {
    if (!(await create(data))) return
    setDraft(NEW, undefined)
    go('/dashboard', { newest: true, focus: 'list' })
  }

  function deleteTask(id: number) {
    void remove(id)
    setDraft(id, undefined)
    go('/dashboard', { focus: 'list' })
  }

  const isEmpty = !isLoading && !error && tasks.length === 0 && total === 0

  function taskPane() {
    if (isNew) {
      return (
        <NewTask
          words={drafts[NEW] ?? EMPTY}
          onWords={(words) => setDraft(NEW, words)}
          onCreate={createTyped}
          creating={creating}
          error={createError}
        />
      )
    }
    if (openId !== null) {
      return (
        <OpenTask
          key={openId}
          id={openId}
          listed={tasks.find((task) => task.id === openId)}
          readOnly={isDemo}
          madeFromNotes={arrival.madeFromNotes === true}
          draft={drafts[openId]}
          onDraft={(words) => setDraft(openId, words)}
          onDelete={() => deleteTask(openId)}
        />
      )
    }
    if (!isEmpty) return null
    return (
      <div className="desk-blank">
        <h2 className="desk-title">No tasks yet</h2>
        {!isDemo && (
          <p className="desk-description">
            Put down what needs doing, in any order and any spelling. Your first task opens here.
          </p>
        )}
      </div>
    )
  }

  return (
    <main className="desk desk-app desk-split" data-view={view}>
      <h1 className="desk-hidden">Your tasks</h1>
      <div className="desk-left" ref={left}>
        <header className="desk-bar">
          <Link className="desk-brand" to="/dashboard">
            Volunteer
          </Link>
          <button type="button" className="desk-link" onClick={logout}>
            Sign out
          </button>
        </header>
        {isDemo ? (
          <p className="desk-sample">
            This sample workspace is read-only: the tasks are made up and AI is off.{' '}
            <Link to="/register">Create an account</Link> to keep your own.
          </p>
        ) : (
          <NotesBox
            onMade={(task) => go(`/tasks/${task.id}`, { madeFromNotes: true, focus: 'task' })}
            onTypeInstead={typeInstead}
          />
        )}

        {actionError && (
          <div role="alert" className="desk-problem">
            <p className="desk-error">{actionError}</p>
            <button type="button" className="desk-link" onClick={dismissActionError}>
              Dismiss
            </button>
          </div>
        )}

        <div className="desk-scroll">
          {isLoading && tasks.length === 0 && (
            <p role="status" className="desk-small">
              Loading your tasks
            </p>
          )}
          {error && (
            <div role="alert" className="desk-problem">
              <p className="desk-error">Your tasks could not be loaded.</p>
              <button type="button" className="desk-button" onClick={() => void fetchTasks()}>
                Try again
              </button>
            </div>
          )}
          {tasks.length > 0 && (
            <TaskList
              tasks={tasks}
              openId={isNew ? null : openId}
              counts={counts}
              linkTo={(id) => `/tasks/${id}`}
              onOpen={(id) => navigate(`/tasks/${id}`, { replace: true })}
              isUnsaved={(id) => drafts[id] !== undefined}
            />
          )}
          {isEmpty && <p className="desk-small desk-list-empty">No tasks yet. They will be listed here.</p>}
          {hasMore && !error && (
            <div className="desk-more">
              {loadMoreError && (
                <p role="alert" className="desk-error">
                  {loadMoreError} The tasks above are still here.
                </p>
              )}
              <button
                type="button"
                className="desk-button desk-button-plain"
                disabled={isLoadingMore}
                onClick={() => void loadMore()}
              >
                {isLoadingMore ? 'Loading' : 'Load more tasks'}
              </button>
            </div>
          )}
        </div>
      </div>

      <section className="desk-right" ref={right} tabIndex={-1} aria-label={isNew ? 'New task' : 'Open task'}>
        {taskPane()}
      </section>
    </main>
  )
}
