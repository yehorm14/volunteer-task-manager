import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { TaskCreate, TaskStatus } from '../../types'
import { describeError } from '../../utils/errors'
import { Icon } from '../ui/Icon'
import { MAX_DESCRIPTION_LENGTH, MAX_TITLE_LENGTH } from '../../utils/limits'
import { StatusSelect } from './StatusSelect'
import { STATUS_LABELS } from '../../utils/status'

interface AddTaskProps {
  /** Where the new task goes unless another status is picked. */
  status: TaskStatus
  canPickStatus?: boolean
  onAdd: (data: TaskCreate) => Promise<unknown>
}

/** Type a title, press Enter, and the field is ready for the next one. */
export function AddTask({ status, canPickStatus = false, onAdd }: AddTaskProps) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [picked, setPicked] = useState<TaskStatus | null>(null)
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const titleInput = useRef<HTMLInputElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const isEmpty = !title && !description

  // Left empty, it folds away again. On click and not on blur: folding moves the list up, and a
  // blur comes before the mouse button is released, so the click would miss what was pressed.
  useEffect(() => {
    if (!open || !isEmpty) return
    const foldAway = (event: MouseEvent) => {
      if (!form.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('click', foldAway)
    return () => document.removeEventListener('click', foldAway)
  }, [open, isEmpty])

  function reset() {
    setTitle('')
    setDescription('')
    setError(null)
  }

  function cancel() {
    reset()
    setPicked(null)
    setOpen(false)
    titleInput.current?.blur()
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (adding || !title.trim()) return titleInput.current?.focus()
    setAdding(true)
    setError(null)
    try {
      await onAdd({ title: title.trim(), description: description.trim() || undefined, status: picked ?? status })
      reset()
      titleInput.current?.focus()
    } catch (err) {
      setError(`The task was not added. ${describeError(err)}`)
    } finally {
      setAdding(false)
    }
  }

  return (
    <form
      ref={form}
      className="add-task"
      data-open={open || undefined}
      onSubmit={submit}
      onKeyDown={(event) => event.key === 'Escape' && cancel()}
    >
      <div className="add-title">
        <Icon name="plus" />
        <input
          ref={titleInput}
          aria-label={canPickStatus ? 'Add a task' : `Add a task to ${STATUS_LABELS[status]}`}
          placeholder="Add a task"
          maxLength={MAX_TITLE_LENGTH}
          enterKeyHint="done"
          value={title}
          onFocus={() => setOpen(true)}
          onChange={(event) => setTitle(event.target.value)}
        />
      </div>
      {open && (
        <>
          <input
            className="add-description"
            aria-label="Description"
            placeholder="Description"
            maxLength={MAX_DESCRIPTION_LENGTH}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
          <div className="add-end">
            {canPickStatus && <StatusSelect label="Status" value={picked ?? status} onChange={setPicked} />}
            <button type="button" className="button" onClick={cancel}>
              Cancel
            </button>
            <button type="submit" className="button button-main" disabled={adding || !title.trim()}>
              {adding ? 'Adding' : 'Add task'}
            </button>
          </div>
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}
