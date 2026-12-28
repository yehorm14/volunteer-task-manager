import type { TaskStatus } from '../../types'
import { TASK_STATUSES, isTaskStatus } from '../../utils/status'

export const STATUS_LABELS: Record<TaskStatus, string> = {
  pending: 'Pending',
  in_progress: 'In progress',
  completed: 'Completed',
}

/** Old rows may hold an unknown status. They hang under Pending, so nobody loses a task. */
export const fieldOf = (status: string): TaskStatus => (isTaskStatus(status) ? status : 'pending')

export const otherStatuses = (status: TaskStatus) => TASK_STATUSES.filter((other) => other !== status)

export type StatusCounts = Record<TaskStatus, number>

export function countByField(tasks: { status: string }[]): StatusCounts {
  const counts: StatusCounts = { pending: 0, in_progress: 0, completed: 0 }
  for (const task of tasks) counts[fieldOf(task.status)] += 1
  return counts
}
