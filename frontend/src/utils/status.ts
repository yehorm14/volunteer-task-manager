import type { Task, TaskStatus } from '../types'

export const TASK_STATUSES: readonly TaskStatus[] = ['pending', 'in_progress', 'completed']

export const STATUS_LABELS: Record<TaskStatus, string> = {
  pending: 'To do',
  in_progress: 'In progress',
  completed: 'Done',
}

export type ListedTask = Pick<Task, 'id' | 'title' | 'description' | 'status'>
export type StatusCounts = Record<TaskStatus, number>

/** True for the three statuses the API accepts. Rows from before the contract may hold anything else. */
export function isTaskStatus(value: string): value is TaskStatus {
  return (TASK_STATUSES as readonly string[]).includes(value)
}

/** Old rows may hold an unknown status. They are listed under To do, so nobody loses a task. */
export const statusOf = (task: { status: string }): TaskStatus => (isTaskStatus(task.status) ? task.status : 'pending')

export function countByStatus(tasks: { status: string }[]): StatusCounts {
  const counts: StatusCounts = { pending: 0, in_progress: 0, completed: 0 }
  for (const task of tasks) counts[statusOf(task)] += 1
  return counts
}
