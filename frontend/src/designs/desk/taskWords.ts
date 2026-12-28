import type { TaskStatus } from '../../types'
import { isTaskStatus } from '../../utils/status'

// Limits from backend/schemas.py.
export const MAX_TITLE_LENGTH = 200
export const MAX_DESCRIPTION_LENGTH = 5000

/** The two pieces of text in a task, as they stand in the form fields. */
export interface TaskWords {
  title: string
  description: string
}

export interface ListedTask {
  id: number
  title: string
  status: string
}

const STATUS_LABELS: Record<TaskStatus, string> = {
  pending: 'Pending',
  in_progress: 'In progress',
  completed: 'Completed',
}

/** Rows from before the status contract may hold anything, so they get their own group. */
export const statusLabel = (status: string) => (isTaskStatus(status) ? STATUS_LABELS[status] : 'Unknown status')

/** What is under way comes first; what is finished comes last. */
const LIST_ORDER: readonly TaskStatus[] = ['in_progress', 'pending', 'completed']

export function groupByStatus<T extends ListedTask>(tasks: T[]) {
  const groups = LIST_ORDER.map((status) => ({
    status: status as TaskStatus | null,
    label: STATUS_LABELS[status],
    tasks: tasks.filter((task) => task.status === status),
  }))
  const unknown = tasks.filter((task) => !isTaskStatus(task.status))
  if (unknown.length > 0) groups.push({ status: null, label: 'Unknown status', tasks: unknown })
  return groups
}

/** Text as the API stores it: trimmed, and null when there is no description. */
export const toSaved = ({ title, description }: TaskWords) => ({
  title: title.trim(),
  description: description.trim() || null,
})
