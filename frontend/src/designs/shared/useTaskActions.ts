import { useState } from 'react'
import { useTasks } from '../../hooks/useTasks'
import type { TaskCreate, TaskStatus } from '../../types'
import { describeError } from '../../utils/errors'

/** Create, move and delete from the task list, with the error wording the current dashboard uses. */
export function useTaskActions() {
  const { tasks, totals, addTask, editTask, removeTask } = useTasks()
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  // Totals cover every task on the server; if they could not be loaded, count what is loaded.
  const count = (status: TaskStatus) =>
    totals?.by_status[status] ?? tasks.filter((task) => task.status === status).length
  const counts: Record<TaskStatus, number> = {
    pending: count('pending'),
    in_progress: count('in_progress'),
    completed: count('completed'),
  }
  const total = totals?.total ?? tasks.length

  const titleOf = (id: number) => tasks.find((task) => task.id === id)?.title ?? 'the task'

  /** Resolves to true when the task was saved, so the form can close. */
  async function create(data: TaskCreate): Promise<boolean> {
    setCreating(true)
    setCreateError(null)
    try {
      await addTask(data)
      return true
    } catch (err) {
      setCreateError(`The task was not created. ${describeError(err)}`)
      return false
    } finally {
      setCreating(false)
    }
  }

  async function move(id: number, status: TaskStatus) {
    setActionError(null)
    const title = titleOf(id)
    try {
      await editTask(id, { status })
    } catch (err) {
      setActionError(`Could not update "${title}". It was restored to its previous status. ${describeError(err)}`)
    }
  }

  async function remove(id: number) {
    setActionError(null)
    const title = titleOf(id)
    try {
      await removeTask(id)
    } catch (err) {
      setActionError(`Could not delete "${title}". It is back in your list. ${describeError(err)}`)
    }
  }

  return {
    counts,
    total,
    create,
    creating,
    createError,
    clearCreateError: () => setCreateError(null),
    move,
    remove,
    actionError,
    dismissActionError: () => setActionError(null),
  }
}
