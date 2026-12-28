import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { useLocation, useMatch, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { useTasks } from '../../hooks/useTasks'
import type { Task, TaskStatus } from '../../types'
import { TASK_STATUSES } from '../../utils/status'
import { useTaskActions } from '../shared/useTaskActions'
import { Board } from './Board'
import { NewSheet, newSheetLayoutId, type NewSheetKind } from './NewSheet'
import { countByField, type StatusCounts } from './statuses'
import { TaskSheet } from './TaskSheet'

/** What this design keeps in the history entry of an open task. */
interface TaskLocationState {
  fromWall?: boolean
  fromNotes?: boolean
}

const byId = (id: string) => document.getElementById(id)

/** The signed-in app. /tasks/:id opens one sheet on top of the same wall. */
export function Wall() {
  const { user, isDemo, logout } = useAuth()
  const { tasks, isLoading, error, fetchTasks, hasMore, isLoadingMore, loadMoreError, loadMore, totals } = useTasks()
  const actions = useTaskActions()
  const navigate = useNavigate()
  const state = useLocation().state as TaskLocationState | null
  const openId = useMatch('/tasks/:id')?.params.id
  const [newSheet, setNewSheet] = useState<{ kind: NewSheetKind; status: TaskStatus } | null>(null)
  const [current, setCurrent] = useState<TaskStatus>('pending')

  const loaded = countByField(tasks)
  const isFirstLoad = isLoading && tasks.length === 0
  const failed = error !== null && tasks.length === 0
  const isEmpty = !isLoading && !failed && actions.total === 0 && tasks.length === 0

  function countFields(): StatusCounts | null {
    if (isFirstLoad || failed) return null
    // With every task on the wall, counting the sheets is exact and changes the moment one drops.
    if (!hasMore) return loaded
    const { in_progress, completed } = actions.counts
    return { pending: actions.total - in_progress - completed, in_progress, completed }
  }
  const counts = countFields()

  function closeTask() {
    if (state?.fromWall) navigate(-1)
    else navigate('/dashboard', { replace: true })
  }

  function openExtracted(task: Task) {
    setNewSheet(null)
    const next: TaskLocationState = { fromWall: true, fromNotes: true }
    navigate(`/tasks/${task.id}`, { state: next })
  }

  function openNewSheet(kind: NewSheetKind, status: TaskStatus) {
    actions.clearCreateError()
    setNewSheet({ kind, status })
  }

  const canAdd = !isDemo && !isFirstLoad && !failed

  const above = (
    <>
      {isFirstLoad && <p role="status">Loading your tasks</p>}
      {failed && (
        <div className="sheet" role="alert">
          <h3>Your tasks did not load</h3>
          <p>{error}. Nothing is lost.</p>
          <button type="button" className="button button-ink" onClick={() => void fetchTasks()}>
            Try again
          </button>
        </div>
      )}
      {canAdd && (
        <div className="new-sheets">
          <NewSheetButton kind="blank" status="pending" label="New task" onOpen={openNewSheet} />
          <NewSheetButton kind="notes" status="pending" label="Paste notes" onOpen={openNewSheet} />
        </div>
      )}
      {isEmpty && <p className="field-note">The wall is empty. {!isDemo && 'Your first task goes here.'}</p>}
    </>
  )

  const loadMoreButton = (status: TaskStatus) =>
    hasMore &&
    (totals === null || (counts?.[status] ?? 0) > loaded[status]) && (
      <div className="load-more">
        <button type="button" className="button button-line" disabled={isLoadingMore} onClick={() => void loadMore()}>
          {isLoadingMore ? 'Loading' : 'Load more tasks'}
        </button>
        {loadMoreError && <p role="alert">{loadMoreError}</p>}
      </div>
    )

  const below = (status: TaskStatus) => (
    <>
      {loadMoreButton(status)}
      {canAdd && status !== 'pending' && (
        <NewSheetButton kind="blank" status={status} label="Add a task" className="add-here" onOpen={openNewSheet} />
      )}
    </>
  )

  const taskId = openId && /^[1-9]\d*$/.test(openId) ? Number(openId) : null

  return (
    <main className="wall">
      <h1 className="visually-hidden">Your tasks</h1>
      <header className="tri wall-top" data-current={current}>
        <p className="brand on-pending">Volunteer</p>
        <p className="on-in_progress">{isDemo && 'Sample workspace. You can look, but not change anything.'}</p>
        <div className="on-completed account">
          {!isDemo && <span>{user?.email}</span>}
          <button type="button" className="text-button" onClick={logout}>
            {isDemo ? 'Leave' : 'Sign out'}
          </button>
        </div>
      </header>
      <Board
        tasks={tasks}
        counts={counts}
        readOnly={isDemo}
        taskHref={(id) => `/tasks/${id}`}
        onMove={(id, status) => void actions.move(id, status)}
        onDelete={(id) => void actions.remove(id)}
        above={{ pending: above }}
        below={Object.fromEntries(TASK_STATUSES.map((status) => [status, below(status)]))}
        current={current}
        onCurrentChange={setCurrent}
      />
      {actions.actionError && (
        <div className="notice notice-floating" role="alert">
          <p>{actions.actionError}</p>
          <button type="button" className="text-button" onClick={actions.dismissActionError}>
            Dismiss
          </button>
        </div>
      )}
      <AnimatePresence>
        {openId !== undefined && (
          <TaskSheet
            key={`task-${openId}`}
            id={taskId}
            onWall={tasks.find((task) => task.id === taskId)}
            readOnly={isDemo}
            fromNotes={state?.fromNotes ?? false}
            onClose={closeTask}
            returnFocus={() =>
              document.querySelector<HTMLElement>(`[data-task-link="${taskId}"]`) ??
              document.querySelector<HTMLElement>('.field h2')
            }
          />
        )}
        {newSheet && (
          <NewSheet
            key={newSheetLayoutId(newSheet.kind, newSheet.status)}
            kind={newSheet.kind}
            status={newSheet.status}
            create={actions.create}
            creating={actions.creating}
            createError={actions.createError}
            onClose={() => setNewSheet(null)}
            onExtracted={openExtracted}
            returnFocus={() => byId(newSheetLayoutId(newSheet.kind, newSheet.status))}
          />
        )}
      </AnimatePresence>
    </main>
  )
}

interface NewSheetButtonProps {
  kind: NewSheetKind
  status: TaskStatus
  label: string
  className?: string
  onOpen: (kind: NewSheetKind, status: TaskStatus) => void
}

function NewSheetButton({ kind, status, label, className = 'sheet new-sheet', onOpen }: NewSheetButtonProps) {
  return (
    <motion.button
      type="button"
      className={className}
      id={newSheetLayoutId(kind, status)}
      layoutId={newSheetLayoutId(kind, status)}
      onClick={() => onOpen(kind, status)}
    >
      {label}
    </motion.button>
  )
}
