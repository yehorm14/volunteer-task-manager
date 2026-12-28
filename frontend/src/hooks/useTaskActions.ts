import { useState } from 'react'
import type { TaskStatus } from '../types'
import { describeError } from '../utils/errors'
import { useTasks } from './useTasks'

/** Move and delete from the list. The list restores itself on failure, and this says why. */
export function useTaskActions() {
  const { tasks, editTask, removeTask } = useTasks()
  const [actionError, setActionError] = useState<string | null>(null)

  const titleOf = (id: number) => tasks.find((task) => task.id === id)?.title ?? 'the task'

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

  return { move, remove, actionError, dismissActionError: () => setActionError(null) }
}
