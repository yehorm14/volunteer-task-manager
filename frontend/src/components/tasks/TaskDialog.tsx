import { useId, useState, type FormEvent } from 'react'
import type { Task, TaskStatus } from '../../types'
import { useCategorise } from '../../hooks/useAiTools'
import { useTask } from '../../hooks/useTask'
import { MAX_DESCRIPTION_LENGTH, MAX_TITLE_LENGTH } from '../../utils/limits'
import { Modal } from '../ui/Modal'
import { StatusSelect } from './StatusSelect'
import { STATUS_LABELS, statusOf } from '../../utils/status'

interface TaskDialogProps {
  /** Null when the address does not hold a usable task number. */
  id: number | null
  /** The same task in the list, shown until the full one has loaded. */
  listed?: Task
  readOnly: boolean
  fromNotes: boolean
  onClose: () => void
  onSaved: () => void
  onDelete: (task: Task) => void
}

interface Draft {
  title: string
  description: string
  status: TaskStatus
}

/** Open a task to read or change it. Nothing changes until Save. */
export function TaskDialog({ id, listed, readOnly, fromNotes, onClose, onSaved, onDelete }: TaskDialogProps) {
  const { task: loaded, isLoading, loadError, retry, save, saving, saveError } = useTask(id)
  const fieldId = useId()
  const [edits, setEdits] = useState<Partial<Draft>>({})
  const task = loadError ? null : (loaded ?? listed)

  if (!task) {
    return (
      <Modal title="Task" onClose={onClose}>
        {isLoading ? (
          <p role="status">Loading the task</p>
        ) : (
          <div role="alert">
            <p>{loadError ?? 'Task not found or you do not have access.'}</p>
            {id !== null && (
              <button type="button" className="button" onClick={retry}>
                Try again
              </button>
            )}
          </div>
        )}
      </Modal>
    )
  }

  if (readOnly) {
    return (
      <Modal title={task.title} onClose={onClose}>
        <p className="reading">{task.description ?? 'No description.'}</p>
        <p>Status: {STATUS_LABELS[statusOf(task)]}</p>
      </Modal>
    )
  }

  const saved: Draft = { title: task.title, description: task.description ?? '', status: statusOf(task) }
  const draft: Draft = { ...saved, ...edits }
  const unsaved = (Object.keys(saved) as (keyof Draft)[]).some((key) => draft[key] !== saved[key])
  const change = (next: Partial<Draft>) => setEdits((before) => ({ ...before, ...next }))

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving || !draft.title.trim()) return
    if (!unsaved) return onClose()
    const done = await save({
      title: draft.title.trim(),
      description: draft.description.trim() || null,
      // An old unknown status shows as To do, and saving repairs it.
      ...(draft.status !== task?.status && { status: draft.status }),
    })
    if (done) onSaved()
  }

  return (
    <Modal title="Edit task" unsaved={unsaved} onClose={onClose}>
      {(requestClose) => (
        <form onSubmit={submit}>
          {fromNotes && <p role="status">Added from your notes. Check that it says what you meant.</p>}
          <label htmlFor={`${fieldId}-title`}>Title</label>
          <input
            id={`${fieldId}-title`}
            required
            maxLength={MAX_TITLE_LENGTH}
            value={draft.title}
            onChange={(event) => change({ title: event.target.value })}
          />
          <label htmlFor={`${fieldId}-description`}>Description</label>
          <textarea
            id={`${fieldId}-description`}
            rows={4}
            maxLength={MAX_DESCRIPTION_LENGTH}
            value={draft.description}
            onChange={(event) => change({ description: event.target.value })}
          />
          <label htmlFor={`${fieldId}-status`}>Status</label>
          <StatusSelect id={`${fieldId}-status`} value={draft.status} onChange={(status) => change({ status })} />
          <Category taskId={task.id} />
          {saveError && (
            <p className="error" role="alert">
              {saveError}
            </p>
          )}
          <footer>
            <button type="button" className="button button-delete" onClick={() => onDelete(task)}>
              Delete
            </button>
            <button type="button" className="button" onClick={requestClose}>
              Cancel
            </button>
            <button type="submit" className="button button-main" disabled={!loaded || saving || !draft.title.trim()}>
              {saving ? 'Saving' : 'Save'}
            </button>
          </footer>
        </form>
      )}
    </Modal>
  )
}

function Category({ taskId }: { taskId: number }) {
  const { suggestion, categorise, loading, error } = useCategorise(taskId)
  return (
    <div className="category">
      <button type="button" className="link-button" disabled={loading} onClick={categorise}>
        {loading ? 'Reading the task' : 'Suggest a category with AI'}
      </button>
      <p role="status">{suggestion}</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
