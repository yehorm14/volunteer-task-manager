import type { TaskStatus } from '../../types'
import { TASK_STATUSES } from '../../utils/status'
import { STATUS_LABELS, type StatusCounts } from './statuses'

interface FieldSwitchProps {
  counts: StatusCounts | null
  current: TaskStatus
  onSelect: (status: TaskStatus) => void
}

/** Phones only: the whole wall in miniature. Tap a colour to go there. */
export function FieldSwitch({ counts, current, onSelect }: FieldSwitchProps) {
  return (
    <nav className="field-switch" aria-label="Statuses">
      {TASK_STATUSES.map((status) => (
        <button
          key={status}
          type="button"
          className={`on-${status}`}
          aria-current={status === current ? 'true' : undefined}
          onClick={() => onSelect(status)}
        >
          <strong>{counts?.[status]}</strong> {STATUS_LABELS[status]}
        </button>
      ))}
    </nav>
  )
}
