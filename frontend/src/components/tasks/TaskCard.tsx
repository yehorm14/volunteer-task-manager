import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Task, TaskStatus } from '../../types'
import TaskStatusBadge from './TaskStatusBadge'
import Button from '../ui/Button'
import { isTaskStatus } from '../../utils/status'

interface TaskCardProps {
  task: Task
  onStatusChange: (id: number, status: TaskStatus) => void
  onDelete: (id: number) => void
  /** Hide the change/delete buttons (sample workspace). */
  readOnly?: boolean
}

const STATUS_CYCLE: Record<TaskStatus, TaskStatus> = {
  pending: 'in_progress',
  in_progress: 'completed',
  completed: 'pending',
}

const STATUS_LABEL: Record<TaskStatus, string> = {
  pending: 'Mark in progress',
  in_progress: 'Mark complete',
  completed: 'Reset to pending',
}

export default function TaskCard({ task, onStatusChange, onDelete, readOnly = false }: TaskCardProps) {
  // Unrecognised legacy statuses are repaired by moving the task back to pending.
  const known = isTaskStatus(task.status)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  return (
    // The title link is stretched over the whole card (::after), so a click anywhere opens the task
    // while keyboard and screen reader users get one real link. The action buttons sit above it.
    <div className="relative bg-slate-900 border border-slate-800 rounded-xl p-5 hover:border-slate-700 focus-within:border-slate-600 transition-colors flex flex-col gap-3 group">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-100 leading-snug line-clamp-2 group-hover:text-white transition-colors">
          <Link
            to={`/tasks/${task.id}`}
            className="after:absolute after:inset-0 after:rounded-xl after:content-[''] focus:outline-none focus-visible:underline"
          >
            {task.title}
          </Link>
        </h2>
        <TaskStatusBadge status={task.status} />
      </div>

      {task.description && (
        <p className="text-sm text-slate-400 line-clamp-2">{task.description}</p>
      )}

      {!readOnly && (
        <div className="relative z-10 flex items-center gap-2 mt-auto pt-3 border-t border-slate-800">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onStatusChange(task.id, known ? STATUS_CYCLE[task.status as TaskStatus] : 'pending')}
            className="text-xs"
          >
            {known ? STATUS_LABEL[task.status as TaskStatus] : 'Reset to pending'}
          </Button>
          {confirmingDelete ? (
            <div className="flex items-center gap-2 ml-auto">
              <span className="text-xs text-slate-400">Delete this task?</span>
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  setConfirmingDelete(false)
                  onDelete(task.id)
                }}
                className="text-xs"
              >
                Confirm
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmingDelete(false)} className="text-xs">
                Cancel
              </Button>
            </div>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmingDelete(true)}
              className="text-xs text-red-400 hover:text-red-300 ml-auto"
            >
              Delete
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
