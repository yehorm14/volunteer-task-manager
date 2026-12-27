import { useEffect, useState } from 'react'
import * as api from '../../services/api'
import { useTasks } from '../../hooks/useTasks'
import type { Task, TaskUpdate } from '../../types'
import { describeError } from '../../utils/errors'

/** One task: load it, save edits, delete it. Errors are ready to show. */
export function useTask(id: number | null) {
  const { editTask, removeTask } = useTasks()
  const [task, setTask] = useState<Task | null>(null)
  const [isLoading, setIsLoading] = useState(id !== null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    setTask(null)
    setLoadError(null)
    setSaveError(null)
    setDeleteError(null)
    setIsLoading(id !== null)
    if (id === null) return
    let stale = false
    api
      .getTask(id)
      .then((loaded) => {
        if (!stale) setTask(loaded)
      })
      .catch((err) => {
        if (stale) return
        const status = (err as { response?: { status?: number } })?.response?.status
        setLoadError(
          status === 404
            ? 'Task not found or you do not have access.'
            : `The task could not be loaded. ${describeError(err)} Please try again.`
        )
      })
      .finally(() => {
        if (!stale) setIsLoading(false)
      })
    return () => {
      stale = true
    }
  }, [id, attempt])

  /** Resolves to true when saved. On failure the form should stay open so nothing typed is lost. */
  async function save(data: TaskUpdate): Promise<boolean> {
    if (!task) return false
    setSaving(true)
    setSaveError(null)
    try {
      setTask(await editTask(task.id, data))
      return true
    } catch (err) {
      setSaveError(`Your changes were not saved. ${describeError(err)}`)
      return false
    } finally {
      setSaving(false)
    }
  }

  /** Resolves to true when deleted. */
  async function remove(): Promise<boolean> {
    if (!task) return false
    setDeleting(true)
    setDeleteError(null)
    try {
      await removeTask(task.id)
      return true
    } catch (err) {
      setDeleteError(`The task was not deleted. ${describeError(err)}`)
      return false
    } finally {
      setDeleting(false)
    }
  }

  const retry = () => setAttempt((n) => n + 1)
  return { task, isLoading, loadError, retry, save, saving, saveError, remove, deleting, deleteError }
}
