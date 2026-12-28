import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { TaskStatus } from '../../../types'
import DeleteDialog from './DeleteDialog'
import Dialog from './Dialog'
import { withStatus, type StageTask } from './useQueue'

const GROUPS: { status: TaskStatus; name: string }[] = [
  { status: 'in_progress', name: 'In progress' },
  { status: 'pending', name: 'Not started' },
  { status: 'completed', name: 'Finished' },
]

export interface OverviewProps {
  tasks: StageTask[]
  counts: Record<TaskStatus, number>
  onShow: (id: number) => void
  onClose: () => void
  /** Open with the finished pile in view. */
  startAtFinished?: boolean
  /** Left out where tasks cannot be deleted. */
  onDelete?: (id: number) => void
  /** Errors and "load more", when the list comes from the server. */
  notice?: ReactNode
  footer?: ReactNode
}

/** The whole queue, opened up: every loaded task on one surface, with a filter to find one. */
export default function Overview({ tasks, counts, onShow, onClose, onDelete, startAtFinished, notice, footer }: OverviewProps) {
  const [filter, setFilter] = useState('')
  const [deleting, setDeleting] = useState<StageTask | null>(null)
  const filterInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const pile = startAtFinished && document.getElementById('group-completed')
    if (!pile) return
    pile.scrollIntoView()
    pile.focus({ preventScroll: true })
  }, [startAtFinished])

  const words = filter.toLowerCase().split(/\s+/).filter(Boolean)
  const found = tasks.filter((task) => {
    const text = `${task.title} ${task.description ?? ''}`.toLowerCase()
    return words.every((word) => text.includes(word))
  })

  return (
    <Dialog className="overview" labelledBy="overview-title" onClose={onClose}>
      {(close) => (
        <div className="overview-inner">
          <div className="overview-bar">
            <h2 id="overview-title">All tasks</h2>
            <button type="button" className="quiet" onClick={close}>
              Close
            </button>
          </div>
          <input
            ref={filterInput}
            className="overview-filter"
            type="search"
            aria-label="Find a task"
            placeholder="Find a task"
            autoComplete="off"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
          <p className="unseen" role="status">
            {words.length > 0 && `${found.length} found`}
          </p>
          {notice}
          {GROUPS.map(({ status, name }) => {
            const rows = withStatus(found, status)
            if (rows.length === 0) return null
            return (
              <section key={status} className="group" aria-labelledby={`group-${status}`}>
                <h3 id={`group-${status}`} tabIndex={-1}>
                  {name} <span>{words.length > 0 ? rows.length : counts[status]}</span>
                </h3>
                <ul>
                  {rows.map((task) => (
                    <li key={task.id}>
                      <button
                        type="button"
                        className="row-title"
                        onClick={() => {
                          close()
                          onShow(task.id)
                        }}
                      >
                        {task.title}
                      </button>
                      {onDelete && (
                        <button
                          type="button"
                          className="quiet row-delete"
                          aria-label={`Delete ${task.title}`}
                          onClick={() => setDeleting(task)}
                        >
                          Delete
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
          {found.length === 0 && <p className="overview-none">No task here matches “{filter.trim()}”.</p>}
          {footer}
          {deleting && onDelete && (
            <DeleteDialog
              title={deleting.title}
              onClose={() => setDeleting(null)}
              onConfirm={() => {
                onDelete(deleting.id)
                filterInput.current?.focus()
              }}
            />
          )}
        </div>
      )}
    </Dialog>
  )
}
