import { useDraggable } from '@dnd-kit/core'
import { motion } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Task, TaskStatus } from '../../types'
import { STATUS_LABELS, fieldOf, otherStatuses } from './statuses'

export type SheetTask = Pick<Task, 'id' | 'title' | 'description' | 'status'>

interface SheetProps {
  task: SheetTask
  /** Where the title leads. Without it the sheet cannot be opened. */
  href?: string
  readOnly: boolean
  canDrag: boolean
  onMove: (status: TaskStatus) => void
  onDelete?: () => void
}

export const sheetLayoutId = (id: number) => `sheet-${id}`

export function Sheet({ task, href, readOnly, canDrag, onMove, onDelete }: SheetProps) {
  const { setNodeRef, setActivatorNodeRef, listeners, attributes, isDragging } = useDraggable({
    id: task.id,
    disabled: !canDrag,
  })
  const describedBy = canDrag ? attributes['aria-describedby'] : undefined

  return (
    <motion.li
      ref={setNodeRef}
      layoutId={sheetLayoutId(task.id)}
      className="sheet"
      data-gap={isDragging || undefined}
      data-draggable={canDrag || undefined}
      {...listeners}
    >
      <motion.div layout="position" className={readOnly ? undefined : 'has-check'}>
        {!readOnly && <Check task={task} onMove={onMove} />}
        <h3>
          {href ? (
            <Link
              ref={setActivatorNodeRef}
              to={href}
              state={{ fromWall: true }}
              draggable={false}
              aria-describedby={describedBy}
              data-task-link={task.id}
            >
              {task.title}
            </Link>
          ) : canDrag ? (
            <span ref={setActivatorNodeRef} {...attributes}>
              {task.title}
            </span>
          ) : (
            task.title
          )}
        </h3>
        {task.description && <p>{task.description}</p>}
        {!readOnly && <SheetActions task={task} onMove={onMove} onDelete={onDelete} />}
      </motion.div>
    </motion.li>
  )
}

/** The copy that follows the pointer. */
export function SheetFace({ task }: { task: SheetTask }) {
  return (
    <div className={`sheet sheet-lifted on-${fieldOf(task.status)}`}>
      <h3>{task.title}</h3>
      {task.description && <p>{task.description}</p>}
    </div>
  )
}

/** One tap finishes the task, and one more brings it back. */
function Check({ task, onMove }: Pick<SheetProps, 'task' | 'onMove'>) {
  const done = fieldOf(task.status) === 'completed'
  return (
    <button
      type="button"
      className="check"
      data-done={done || undefined}
      aria-label={done ? `Put ${task.title} back to Pending` : `Finish ${task.title}`}
      onClick={() => onMove(done ? 'pending' : 'completed')}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <path d="m7.5 12.5 3 3 6-6.5" />
      </svg>
    </button>
  )
}

type Asking = 'move' | 'delete' | null

/** Move and Delete swap places with their follow-up question, in the same row. */
function SheetActions({ task, onMove, onDelete }: Pick<SheetProps, 'task' | 'onMove' | 'onDelete'>) {
  const [asking, setAsking] = useState<Asking>(null)
  const [cancelled, setCancelled] = useState<Asking>(null)

  function ask(question: Asking) {
    setCancelled(null)
    setAsking(question)
  }

  function cancel() {
    setCancelled(asking)
    setAsking(null)
  }

  if (asking === null) {
    return (
      <div className="sheet-actions">
        <button
          type="button"
          className="text-button"
          autoFocus={cancelled === 'move'}
          aria-label={`Move ${task.title}`}
          onClick={() => ask('move')}
        >
          Move
        </button>
        {onDelete && (
          <button
            type="button"
            className="text-button"
            autoFocus={cancelled === 'delete'}
            aria-label={`Delete ${task.title}`}
            onClick={() => ask('delete')}
          >
            Delete
          </button>
        )}
      </div>
    )
  }

  return (
    <div
      className="sheet-actions sheet-question"
      role="group"
      aria-label={asking === 'move' ? `Move ${task.title} to` : `Delete ${task.title}?`}
      onKeyDown={(event) => event.key === 'Escape' && cancel()}
    >
      {asking === 'move' ? (
        otherStatuses(fieldOf(task.status)).map((status, index) => (
          <button
            key={status}
            type="button"
            className={`button on-${status}`}
            autoFocus={index === 0}
            onClick={() => onMove(status)}
          >
            {STATUS_LABELS[status]}
          </button>
        ))
      ) : (
        <button type="button" className="button button-danger" autoFocus onClick={onDelete}>
          Delete for good
        </button>
      )}
      <button type="button" className="text-button" onClick={cancel}>
        {asking === 'move' ? 'Cancel' : 'Keep it'}
      </button>
    </div>
  )
}
