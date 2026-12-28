import { useId, useState } from 'react'
import type { TaskStatus } from '../../types'
import { TASK_STATUSES } from '../../utils/status'
import { Icon } from './Icon'
import { STATUS_LABELS, statusOf, type ListedTask, type StatusCounts } from './statuses'
import { TaskItem, type TaskHandlers } from './TaskItem'

interface ListViewProps extends TaskHandlers {
  tasks: ListedTask[]
  counts: StatusCounts
  /** One status only: no headings needed. */
  show: TaskStatus | null
  /** While searching, nothing stays folded away. */
  searching?: boolean
}

export function ListView({ tasks, counts, show, searching = false, ...handlers }: ListViewProps) {
  const rows = (status: TaskStatus) =>
    tasks.filter((task) => statusOf(task) === status).map((task) => <TaskItem key={task.id} task={task} {...handlers} />)

  if (show) return <ul className="tasks">{rows(show)}</ul>

  return TASK_STATUSES.map((status) => {
    const items = rows(status)
    if (items.length === 0 && counts[status] === 0) return null
    if (items.length === 0 && searching) return null
    return (
      <Group
        key={status}
        status={status}
        count={searching ? items.length : counts[status]}
        startsOpen={status !== 'completed'}
        forceOpen={searching}
      >
        {items}
      </Group>
    )
  })
}

interface GroupProps {
  status: TaskStatus
  count: number
  startsOpen: boolean
  forceOpen: boolean
  children: React.ReactNode
}

function Group({ status, count, startsOpen, forceOpen, children }: GroupProps) {
  const [open, setOpen] = useState(startsOpen)
  const listId = useId()
  const shown = open || forceOpen
  return (
    <section className="group" data-status={status}>
      <h2>
        <button type="button" aria-expanded={shown} aria-controls={listId} disabled={forceOpen} onClick={() => setOpen(!open)}>
          <Icon name="chevron" />
          {STATUS_LABELS[status]} <span className="count">{count}</span>
        </button>
      </h2>
      <ul id={listId} className="tasks" hidden={!shown}>
        {children}
      </ul>
    </section>
  )
}
