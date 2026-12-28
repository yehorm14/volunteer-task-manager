import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useMatch, useNavigate, useSearchParams } from 'react-router-dom'
import { AddTask } from '../components/tasks/AddTask'
import { BoardView } from '../components/tasks/BoardView'
import { DeleteDialog } from '../components/tasks/DeleteDialog'
import { ListView } from '../components/tasks/ListView'
import { NotesDialog } from '../components/tasks/NotesDialog'
import { TaskDialog } from '../components/tasks/TaskDialog'
import type { TaskHandlers } from '../components/tasks/TaskItem'
import { Icon } from '../components/ui/Icon'
import { Toast, type ToastMessage } from '../components/ui/Toast'
import { useAuth } from '../hooks/useAuth'
import { useIsNarrow } from '../hooks/useIsNarrow'
import { useTaskActions } from '../hooks/useTaskActions'
import { useTasks } from '../hooks/useTasks'
import type { Task, TaskStatus } from '../types'
import {
  STATUS_LABELS,
  TASK_STATUSES,
  countByStatus,
  isTaskStatus,
  statusOf,
  type ListedTask,
  type StatusCounts,
} from '../utils/status'

const VIEW_KEY = 'task-view'
type View = 'list' | 'board'

/** What this page keeps in the history entry of an open task. */
interface TaskLocationState {
  fromList?: boolean
  fromNotes?: boolean
}

/** Every word has to appear somewhere in the title or description. */
function matches(task: ListedTask, search: string): boolean {
  const text = `${task.title} ${task.description ?? ''}`.toLowerCase()
  return search.toLowerCase().split(/\s+/).every((word) => text.includes(word))
}

/** The signed-in app. /tasks/:id opens one task on top of the same page. */
export function TasksPage() {
  const { user, isDemo, logout } = useAuth()
  const {
    tasks,
    totals,
    isLoading,
    error,
    fetchTasks,
    addTask,
    hasMore,
    isLoadingMore,
    loadMoreError,
    loadMore,
    setStatusFilter,
  } = useTasks()
  const actions = useTaskActions()
  const navigate = useNavigate()
  const state = useLocation().state as TaskLocationState | null
  const openId = useMatch('/tasks/:id')?.params.id
  const [params] = useSearchParams()
  const isNarrow = useIsNarrow()
  const heading = useRef<HTMLHeadingElement>(null)
  const [view, setView] = useState<View>(() => (localStorage.getItem(VIEW_KEY) === 'board' ? 'board' : 'list'))
  const [search, setSearch] = useState('')
  const [pastingNotes, setPastingNotes] = useState(false)
  const [deleting, setDeleting] = useState<ListedTask | null>(null)
  const [toast, setToast] = useState<ToastMessage | null>(null)

  // The chosen list is in the address, so Back works and an open task keeps it.
  const showParam = params.get('show') ?? ''
  const show = isTaskStatus(showParam) ? showParam : null
  const query = show ? `?show=${show}` : ''
  const searching = search.trim() !== ''
  const asBoard = view === 'board' && !show && !isNarrow

  // The server filters too, so a list finds its tasks beyond the first page.
  useEffect(() => {
    setStatusFilter(show)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new choice should reload
  }, [show])

  const found = searching ? tasks.filter((task) => matches(task, search)) : tasks
  const visible = show ? found.filter((task) => statusOf(task) === show) : found
  const isWaiting = isLoading && visible.length === 0
  const counts = countAll()

  /** Null when the numbers are not known. */
  function countAll(): StatusCounts | null {
    // With every task loaded, counting them is exact and changes the moment one moves.
    if (!show && !hasMore && !isLoading) return countByStatus(tasks)
    if (totals) {
      const { in_progress = 0, completed = 0 } = totals.by_status
      return { pending: totals.total - in_progress - completed, in_progress, completed }
    }
    return show || isLoading ? null : countByStatus(tasks)
  }

  function pickView(next: View) {
    setView(next)
    localStorage.setItem(VIEW_KEY, next)
  }

  function move(task: ListedTask, status: TaskStatus) {
    const before = statusOf(task)
    void actions.move(task.id, status)
    setToast({
      text: status === 'completed' ? 'Task done' : `Moved to ${STATUS_LABELS[status]}`,
      undo: () => void actions.move(task.id, before),
    })
    // The task leaves its place, and the focus would go with it.
    heading.current?.focus({ preventScroll: true })
  }

  function closeTask() {
    if (state?.fromList) navigate(-1)
    else navigate(`/dashboard${query}`, { replace: true })
  }

  function confirmDelete(task: ListedTask) {
    setDeleting(null)
    if (openId !== undefined) closeTask()
    void actions.remove(task.id)
    setToast({ text: 'Task deleted' })
    heading.current?.focus({ preventScroll: true })
  }

  function openExtracted(task: Task) {
    setPastingNotes(false)
    const next: TaskLocationState = { fromList: true, fromNotes: true }
    navigate(`/tasks/${task.id}${query}`, { state: next })
  }

  const handlers: TaskHandlers = {
    hrefOf: (id) => `/tasks/${id}${query}`,
    onMove: move,
    onDelete: setDeleting,
    readOnly: isDemo,
  }
  const taskId = openId && /^[1-9]\d*$/.test(openId) ? Number(openId) : null
  const emptyText = searching
    ? `No tasks match “${search.trim()}”.`
    : show
      ? `Nothing under ${STATUS_LABELS[show]}.`
      : isDemo
        ? 'There are no tasks here.'
        : 'No tasks yet. Add your first one above.'

  return (
    <div className="app">
      <aside>
        <p className="brand">Volunteer</p>
        <nav aria-label="Lists">
          <Link to="/dashboard" aria-current={show ? undefined : 'page'}>
            All tasks {counts && <span className="count">{counts.pending + counts.in_progress + counts.completed}</span>}
          </Link>
          {TASK_STATUSES.map((status) => (
            <Link
              key={status}
              to={`/dashboard?show=${status}`}
              data-status={status}
              aria-current={show === status ? 'page' : undefined}
            >
              {STATUS_LABELS[status]} {counts && <span className="count">{counts[status]}</span>}
            </Link>
          ))}
        </nav>
        <div className="account">
          {!isDemo && <p title={user?.email}>{user?.email}</p>}
          <button type="button" className="link-button" onClick={logout}>
            {isDemo ? 'Leave the sample' : 'Sign out'}
          </button>
        </div>
      </aside>

      <main data-view={asBoard ? 'board' : 'list'}>
        {isDemo && (
          <p className="banner" role="status">
            This is a read-only sample with made-up tasks. Leave it and create an account to manage your own.
          </p>
        )}
        <header className="page-head">
          <h1 ref={heading} tabIndex={-1}>
            {show ? STATUS_LABELS[show] : 'All tasks'}
          </h1>
          <div className="tools">
            <label className="search">
              <Icon name="search" />
              <input
                type="search"
                aria-label="Search tasks"
                placeholder="Search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            {!show && !isNarrow && (
              <div className="view-switch" role="group" aria-label="View">
                <button type="button" aria-pressed={!asBoard} onClick={() => pickView('list')}>
                  <Icon name="list" /> List
                </button>
                <button type="button" aria-pressed={asBoard} onClick={() => pickView('board')}>
                  <Icon name="board" /> Board
                </button>
              </div>
            )}
            {!isDemo && (
              <button type="button" className="button" onClick={() => setPastingNotes(true)}>
                <Icon name="notes" /> Add from notes
              </button>
            )}
          </div>
        </header>

        {actions.actionError && (
          <div className="ask" role="alert">
            <p>{actions.actionError}</p>
            <button type="button" className="button" onClick={actions.dismissActionError}>
              Dismiss
            </button>
          </div>
        )}
        {!isDemo && !asBoard && <AddTask key={show} status={show ?? 'pending'} canPickStatus onAdd={addTask} />}
        {isWaiting && <p className="empty" role="status">Loading your tasks</p>}
        {error && !isLoading && (
          <div className="ask" role="alert">
            <p>{error}</p>
            <button type="button" className="button" onClick={() => void fetchTasks()}>
              Try again
            </button>
          </div>
        )}
        {!isWaiting && !(error && visible.length === 0) && (
          <>
            {visible.length === 0 && (!asBoard || searching) && !hasMore && <p className="empty">{emptyText}</p>}
            {asBoard ? (
              <BoardView
                tasks={visible}
                counts={searching || !counts ? countByStatus(visible) : counts}
                onAdd={addTask}
                {...handlers}
              />
            ) : (
              <ListView tasks={visible} counts={counts ?? countByStatus(visible)} show={show} searching={searching} {...handlers} />
            )}
            {hasMore && (
              <div className="load-more">
                {searching && <p>Only the {tasks.length} tasks loaded so far were searched.</p>}
                <button type="button" className="button" disabled={isLoadingMore} onClick={() => void loadMore()}>
                  {isLoadingMore ? 'Loading' : loadMoreError ? 'Try again' : 'Load more tasks'}
                </button>
                {loadMoreError && <p role="alert">{loadMoreError} Your loaded tasks are still here.</p>}
              </div>
            )}
          </>
        )}
      </main>

      <Toast message={actions.actionError ? null : toast} onClose={() => setToast(null)} />
      {openId !== undefined && (
        <TaskDialog
          key={openId}
          id={taskId}
          listed={tasks.find((task) => task.id === taskId)}
          readOnly={isDemo}
          fromNotes={state?.fromNotes ?? false}
          onClose={closeTask}
          onSaved={() => {
            closeTask()
            setToast({ text: 'Changes saved' })
          }}
          onDelete={setDeleting}
        />
      )}
      {pastingNotes && <NotesDialog onClose={() => setPastingNotes(false)} onExtracted={openExtracted} />}
      {deleting && (
        <DeleteDialog task={deleting} onClose={() => setDeleting(null)} onConfirm={() => confirmDelete(deleting)} />
      )}
    </div>
  )
}
