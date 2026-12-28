import type { TaskStatus } from '../../types'
import { TASK_STATUSES } from '../../utils/status'
import { STATUS_LABELS } from './statuses'

interface StatusSelectProps {
  id?: string
  label?: string
  value: TaskStatus
  onChange: (status: TaskStatus) => void
}

export function StatusSelect({ id, label, value, onChange }: StatusSelectProps) {
  return (
    <select id={id} aria-label={label} value={value} onChange={(event) => onChange(event.target.value as TaskStatus)}>
      {TASK_STATUSES.map((status) => (
        <option key={status} value={status}>
          {STATUS_LABELS[status]}
        </option>
      ))}
    </select>
  )
}
