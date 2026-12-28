import type { Task, TaskStatus } from '../../types'
import { isTaskStatus } from '../../utils/status'

export type ListedTask = Pick<Task, 'id' | 'title' | 'description' | 'status'>
export type StatusCounts = Record<TaskStatus, number>

export const STATUS_LABELS: Record<TaskStatus, string> = {
  pending: 'To do',
  in_progress: 'In progress',
  completed: 'Done',
}

/** Old rows may hold an unknown status. They are listed under To do, so nobody loses a task. */
export const statusOf = (task: { status: string }): TaskStatus => (isTaskStatus(task.status) ? task.status : 'pending')

export function countByStatus(tasks: { status: string }[]): StatusCounts {
  const counts: StatusCounts = { pending: 0, in_progress: 0, completed: 0 }
  for (const task of tasks) counts[statusOf(task)] += 1
  return counts
}

export function matches(task: ListedTask, search: string): boolean {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  const text = `${task.title} ${task.description ?? ''}`.toLowerCase()
  return words.every((word) => text.includes(word))
}
