import type { HTMLAttributes, Ref } from 'react'
import { Link } from 'react-router-dom'
import type { TaskStatus } from '../../types'
import { STATUS_LABELS, statusOf, type ListedTask } from '../../utils/status'
import { TaskMenu } from './TaskMenu'

export interface TaskHandlers {
  /** Where a task opens. Without it the task cannot be opened. */
  hrefOf?: (id: number) => string
  onMove: (task: ListedTask, status: TaskStatus) => void
  onDelete?: (task: ListedTask) => void
  readOnly: boolean
}

interface TaskItemProps extends TaskHandlers, Omit<HTMLAttributes<HTMLLIElement>, 'children'> {
  task: ListedTask
  ref?: Ref<HTMLLIElement>
}

/** One task, as a row in the list or a card on the board: tick, title, menu. */
export function TaskItem({ task, hrefOf, onMove, onDelete, readOnly, ...rest }: TaskItemProps) {
  const status = statusOf(task)
  const done = status === 'completed'
  const href = hrefOf?.(task.id)

  return (
    <li className="task" data-status={status} {...rest}>
      {readOnly ? (
        <span className="tick" aria-hidden="true">
          <Tick />
        </span>
      ) : (
        <button
          type="button"
          className="tick"
          role="checkbox"
          aria-checked={done}
          aria-label={`Done: ${task.title}`}
          title={done ? `Move back to ${STATUS_LABELS.pending}` : 'Mark as done'}
          onClick={() => onMove(task, done ? 'pending' : 'completed')}
        >
          <Tick />
        </button>
      )}
      <div className="task-text">
        {href ? (
          <Link to={href} state={{ fromList: true }} draggable={false} className="task-title">
            {task.title}
          </Link>
        ) : (
          <span className="task-title">{task.title}</span>
        )}
        {task.description && <p>{task.description}</p>}
      </div>
      {!readOnly && (
        <TaskMenu
          task={task}
          href={href}
          onMove={(to) => onMove(task, to)}
          onDelete={onDelete && (() => onDelete(task))}
        />
      )}
    </li>
  )
}

function Tick() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12.3 2.8 2.7 5.2-5.6" />
    </svg>
  )
}
