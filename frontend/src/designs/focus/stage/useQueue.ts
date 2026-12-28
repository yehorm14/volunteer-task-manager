import { useState } from 'react'
import type { Task, TaskStatus } from '../../../types'
import { isTaskStatus } from '../../../utils/status'

export type StageTask = Pick<Task, 'id' | 'title' | 'description' | 'status'>

/** Rows from before the status contract may hold anything; they still need doing. */
export const statusOf = (task: StageTask): TaskStatus => (isTaskStatus(task.status) ? task.status : 'pending')

export const withStatus = <T extends StageTask>(tasks: T[], status: TaskStatus) =>
  tasks.filter((task) => statusOf(task) === status)

/**
 * Decides what is on the stage. Started tasks come first, then the ones not started, then whatever
 * was skipped. Skipping and jumping live here only: neither is saved.
 */
export function useQueue<T extends StageTask>(tasks: T[]) {
  const [skipped, setSkipped] = useState<number[]>([])
  const [chosen, setChosen] = useState<number | null>(null)

  const open = [...withStatus(tasks, 'in_progress'), ...withStatus(tasks, 'pending')]
  const queue = [
    ...open.filter((task) => !skipped.includes(task.id)),
    ...skipped.flatMap((id) => open.filter((task) => task.id === id)),
  ]
  const current = tasks.find((task) => task.id === chosen) ?? queue[0] ?? null

  return {
    current,
    upcoming: queue.filter((task) => task !== current),
    show: setChosen,
    /** Let the front of the queue take the stage again. */
    release: () => setChosen(null),
    skip(id: number) {
      setSkipped((ids) => [...ids.filter((other) => other !== id), id])
      setChosen(null)
    },
  }
}
