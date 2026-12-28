import { useId } from 'react'
import { TASK_STATUSES } from '../../utils/status'
import type { TaskStatus } from '../../types'
import { statusLabel } from './taskWords'

interface StatusChoiceProps {
  status: string
  /** Leave out to show the status as plain text. */
  onChange?: (status: TaskStatus) => void
  disabled?: boolean
}

export default function StatusChoice({ status, onChange, disabled }: StatusChoiceProps) {
  const name = useId()
  if (!onChange) return <p className="desk-status-text">{statusLabel(status)}</p>
  return (
    <fieldset className="desk-status" disabled={disabled}>
      <legend className="desk-hidden">Status</legend>
      {TASK_STATUSES.map((option) => (
        <label key={option}>
          <input type="radio" name={name} checked={status === option} onChange={() => onChange(option)} />
          {statusLabel(option)}
        </label>
      ))}
    </fieldset>
  )
}
