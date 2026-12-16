import { createContext, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import * as api from '../services/api'
import type { Task, TaskCreate, TaskStatus, TaskTotals, TaskUpdate } from '../types'

interface TasksContextValue {
  tasks: Task[]
  isLoading: boolean
  error: string | null
  /** Whether the server has more tasks (for the current filter) than are loaded. */
  hasMore: boolean
  isLoadingMore: boolean
  loadMoreError: string | null
  loadMore: () => Promise<void>
  /** Counts across all of the user's tasks; null until loaded or if the request failed. */
  totals: TaskTotals | null
  /** Status the loaded list is limited to on the server, or null for every task. */
  statusFilter: TaskStatus | null
  setStatusFilter: (status: TaskStatus | null) => void
  fetchTasks: () => Promise<void>
  addTask: (data: TaskCreate) => Promise<Task>
  /** Add or replace a task that was already saved on the server (e.g. by AI extraction). */
  insertTask: (task: Task) => void
  editTask: (id: number, data: TaskUpdate) => Promise<Task>
  removeTask: (id: number) => Promise<void>
}

const TasksContext = createContext<TasksContextValue | null>(null)

export function TasksProvider({ children }: { children: ReactNode }) {
  const [tasks, setTasksState] = useState<Task[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null)
  const [totals, setTotals] = useState<TaskTotals | null>(null)
  const [statusFilter, setStatusFilterState] = useState<TaskStatus | null>(null)

  // The ref is the source of truth for the current list so that rollbacks and
  // overlapping requests never work from a stale render closure.
  const tasksRef = useRef<Task[]>([])
  const latestFetch = useRef(0)
  const mutations = useRef(0)
  // Last state the server confirmed for each task, used to roll back a failed edit.
  const confirmed = useRef(new Map<number, Task>())
  // Edits to one task run one after another, so the server applies them in the order the user
  // made them and the last edit wins there as well as on screen.
  const editQueue = useRef(new Map<number, Promise<unknown>>())
  // The newest edit of each `${taskId}:${field}`; an older edit never overwrites or rolls back a field
  // that a newer edit has changed.
  const fieldOwner = useRef(new Map<string, number>())
  const editSeq = useRef(0)
  const statusFilterRef = useRef<TaskStatus | null>(null)
  // Paging: how many rows of the server's list (for the current filter) are loaded, and which tasks
  // came from those pages, so a delete or a status change that leaves the filter keeps the offset right.
  const serverOffset = useRef(0)
  const pagedIds = useRef(new Set<number>())
  const loadingMore = useRef(false)
  // Counts leavePage calls, so a page requested before a delete landed can be asked for again.
  const pageShifts = useRef(0)
  const latestTotals = useRef(0)

  async function refreshTotals() {
    const requestId = ++latestTotals.current
    try {
      const data = await api.getTaskTotals()
      if (requestId === latestTotals.current) setTotals(data)
    } catch {
      // The dashboard falls back to counting the loaded tasks.
      if (requestId === latestTotals.current) setTotals(null)
    }
  }

  /** A task this client loaded from a page no longer sits in that place on the server. */
  function leavePage(id: number) {
    if (pagedIds.current.delete(id)) {
      serverOffset.current = Math.max(0, serverOffset.current - 1)
      pageShifts.current++
    }
  }

  function confirm(task: Task) {
    confirmed.current.set(task.id, task)
  }

  function commit(updater: (prev: Task[]) => Task[]) {
    tasksRef.current = updater(tasksRef.current)
    setTasksState(tasksRef.current)
  }

  async function fetchTasks() {
    const requestId = ++latestFetch.current
    setIsLoading(true)
    setError(null)
    setLoadMoreError(null)
    void refreshTotals()
    const maxAttempts = 3
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const mutationsAtStart = mutations.current
      try {
        const page = await api.getTaskPage({ status: statusFilterRef.current ?? undefined })
        const data = page.tasks
        // A newer fetch has started: this response is stale, drop it.
        if (requestId !== latestFetch.current) return
        // The list was read before a create/edit/delete finished, so it may
        // not include that change: read it again instead of showing old data.
        if (mutations.current !== mutationsAtStart && attempt < maxAttempts) continue
        confirmed.current = new Map(data.map((t) => [t.id, t]))
        pagedIds.current = new Set(data.map((t) => t.id))
        serverOffset.current = data.length
        setHasMore(page.hasMore)
        commit(() => data)
        break
      } catch {
        if (requestId !== latestFetch.current) return
        setError('Failed to load tasks')
        break
      }
    }
    setIsLoading(false)
  }

  async function loadMore() {
    if (loadingMore.current) return
    loadingMore.current = true
    const requestId = latestFetch.current
    setIsLoadingMore(true)
    setLoadMoreError(null)
    try {
      let page: api.TaskPage
      // If a delete or a status change leaving the filter landed while the page was on its way, the
      // server's list moved up and the answer may have skipped a task: ask again from the new offset.
      for (let attempt = 0; ; attempt++) {
        const shiftsAtStart = pageShifts.current
        page = await api.getTaskPage({ offset: serverOffset.current, status: statusFilterRef.current ?? undefined })
        if (pageShifts.current === shiftsAtStart || attempt >= 2) break
      }
      // The list was reloaded (e.g. the filter changed) while this page was on its way.
      if (requestId !== latestFetch.current) return
      for (const t of page.tasks) {
        pagedIds.current.add(t.id)
        if (!confirmed.current.has(t.id)) confirm(t)
      }
      serverOffset.current += page.tasks.length
      setHasMore(page.hasMore)
      // Already visible tasks (e.g. one created here since) keep their current state.
      commit((prev) => {
        const seen = new Set(prev.map((t) => t.id))
        return [...prev, ...page.tasks.filter((t) => !seen.has(t.id))]
      })
    } catch {
      // Keep everything already shown; the user can try again.
      if (requestId === latestFetch.current) setLoadMoreError('More tasks could not be loaded.')
    } finally {
      loadingMore.current = false
      setIsLoadingMore(false)
    }
  }

  function setStatusFilter(status: TaskStatus | null) {
    if (status === statusFilterRef.current) return
    statusFilterRef.current = status
    setStatusFilterState(status)
    void fetchTasks()
  }

  useEffect(() => {
    void fetchTasks()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function addTask(data: TaskCreate): Promise<Task> {
    mutations.current++
    try {
      const task = await api.createTask(data)
      confirm(task)
      commit((prev) => [task, ...prev])
      void refreshTotals()
      return task
    } finally {
      mutations.current++
    }
  }

  function insertTask(task: Task) {
    // A fetch that started before this task was saved may not include it: make it re-read.
    mutations.current += 2
    confirm(task)
    void refreshTotals()
    commit((prev) =>
      prev.some((t) => t.id === task.id)
        ? prev.map((t) => (t.id === task.id ? task : t))
        : [task, ...prev]
    )
  }

  async function editTask(id: number, data: TaskUpdate): Promise<Task> {
    mutations.current++
    const seq = ++editSeq.current
    const keys = Object.keys(data) as (keyof TaskUpdate)[]
    for (const key of keys) fieldOwner.current.set(`${id}:${key}`, seq)
    const ownedByThisEdit = (key: string) => fieldOwner.current.get(`${id}:${key}`) === seq
    const before = tasksRef.current.find((t) => t.id === id)
    // Optimistic update
    commit((prev) => prev.map((t) => (t.id === id ? { ...t, ...data } : t)))

    const previous = editQueue.current.get(id) ?? Promise.resolve()
    const request = previous.catch(() => undefined).then(() => api.updateTask(id, data))
    const settled = request.catch(() => undefined)
    editQueue.current.set(id, settled)
    try {
      const updated = await request
      confirm(updated)
      if ('status' in data) {
        const filter = statusFilterRef.current
        if (filter && updated.status !== filter) leavePage(id)
        void refreshTotals()
      }
      // Fields that a newer, still pending edit changed keep their newer value; that edit's own
      // response (sent after this one) brings the final state.
      commit((prev) =>
        prev.map((t) => {
          if (t.id !== id) return t
          const merged: Task = { ...updated }
          for (const [ownerKey, ownerSeq] of fieldOwner.current) {
            const [taskId, field] = ownerKey.split(':')
            if (Number(taskId) === id && ownerSeq > seq) {
              ;(merged as unknown as Record<string, unknown>)[field] = (t as unknown as Record<string, unknown>)[field]
            }
          }
          return merged
        })
      )
      return updated
    } catch (err) {
      // Roll back only the fields this edit still owns, to what the server last confirmed, so a
      // newer edit (successful or still pending) is never undone.
      const base = confirmed.current.get(id) ?? before
      if (base) {
        commit((prev) =>
          prev.map((t) => {
            if (t.id !== id) return t
            const restored: Task = { ...t }
            for (const key of keys) {
              if (ownedByThisEdit(key)) {
                ;(restored as unknown as Record<string, unknown>)[key] = base[key]
              }
            }
            return restored
          })
        )
      }
      throw err
    } finally {
      for (const key of keys) if (ownedByThisEdit(key)) fieldOwner.current.delete(`${id}:${key}`)
      if (editQueue.current.get(id) === settled) editQueue.current.delete(id)
      mutations.current++
    }
  }

  async function removeTask(id: number): Promise<void> {
    mutations.current++
    const before = tasksRef.current.find((t) => t.id === id)
    // Optimistic removal
    commit((prev) => prev.filter((t) => t.id !== id))
    try {
      await api.deleteTask(id)
      leavePage(id)
      confirmed.current.delete(id)
      void refreshTotals()
    } catch (err) {
      // Put the task back (unless a refetch already did)
      if (before) {
        commit((prev) =>
          prev.some((t) => t.id === id) ? prev : [...prev, before].sort((a, b) => a.id - b.id)
        )
      }
      throw err
    } finally {
      mutations.current++
    }
  }

  return (
    <TasksContext.Provider
      value={{
        tasks,
        isLoading,
        error,
        hasMore,
        isLoadingMore,
        loadMoreError,
        loadMore,
        totals,
        statusFilter,
        setStatusFilter,
        fetchTasks,
        addTask,
        insertTask,
        editTask,
        removeTask,
      }}
    >
      {children}
    </TasksContext.Provider>
  )
}

export function useTasks(): TasksContextValue {
  const ctx = useContext(TasksContext)
  if (!ctx) throw new Error('useTasks must be used within TasksProvider')
  return ctx
}
