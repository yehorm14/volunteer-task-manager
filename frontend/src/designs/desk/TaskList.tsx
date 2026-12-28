import type { KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import type { TaskStatus } from '../../types'
import { isWide } from './screen'
import { groupByStatus, type ListedTask } from './taskWords'

interface TaskListProps {
  tasks: ListedTask[]
  openId: number | null
  /** Arrow keys open tasks as they move while both panes are visible. */
  onOpen: (id: number) => void
  /** Rows are links when each task has an address, and buttons otherwise. */
  linkTo?: (id: number) => string
  counts?: Record<TaskStatus, number>
  isUnsaved?: (id: number) => boolean
}

const STEPS: Record<string, (index: number, last: number) => number> = {
  ArrowDown: (index, last) => Math.min(index + 1, last),
  ArrowUp: (index) => Math.max(index - 1, 0),
  Home: () => 0,
  End: (_, last) => last,
}

export default function TaskList({ tasks, openId, onOpen, linkTo, counts, isUnsaved }: TaskListProps) {
  const groups = groupByStatus(tasks)
  const ordered = groups.flatMap((group) => group.tasks)
  // One Tab stop for the whole list; arrow keys do the rest.
  const tabStop = ordered.some((task) => task.id === openId) ? openId : ordered[0]?.id

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const step = STEPS[event.key]
    const rows = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-task]')]
    const index = rows.indexOf(document.activeElement as HTMLElement)
    if (!step || index < 0) return
    event.preventDefault()
    const row = rows[step(index, rows.length - 1)]
    row.focus()
    if (isWide()) onOpen(Number(row.dataset.task))
  }

  return (
    <nav className="desk-list" aria-label="Tasks" onKeyDown={onKeyDown}>
      {groups.map((group) => {
        const count = group.status && counts ? counts[group.status] : group.tasks.length
        return (
          <section key={group.label}>
            <h2>
              {group.label} <span>{count}</span>
            </h2>
            <ul>
              {group.tasks.map((task) => {
                const row = {
                  className: 'desk-row',
                  'data-task': task.id,
                  'aria-current': task.id === openId ? ('true' as const) : undefined,
                  tabIndex: task.id === tabStop ? 0 : -1,
                  children: (
                    <>
                      {task.title}
                      {isUnsaved?.(task.id) && <em>Not saved yet</em>}
                    </>
                  ),
                }
                return (
                  <li key={task.id}>
                    {linkTo ? (
                      <Link to={linkTo(task.id)} {...row} />
                    ) : (
                      <button type="button" onClick={() => onOpen(task.id)} {...row} />
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </nav>
  )
}
