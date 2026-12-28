import { useId, type FormEvent } from 'react'
import type { Task } from '../../types'
import { MAX_NOTES_LENGTH, useNotesToTask } from '../../hooks/useAiTools'
import { Modal } from '../ui/Modal'

interface NotesDialogProps {
  onClose: () => void
  /** The notes became a saved task. */
  onExtracted: (task: Task) => void
}

export function NotesDialog({ onClose, onExtracted }: NotesDialogProps) {
  const { notes, setNotes, tooLong, canExtract, extract, loading, error } = useNotesToTask()
  const id = useId()

  async function submit(event: FormEvent) {
    event.preventDefault()
    const task = await extract()
    if (task) onExtracted(task)
  }

  return (
    <Modal title="Add a task from notes" unsaved={notes.trim() !== ''} onClose={onClose}>
      {(requestClose) => (
        <form onSubmit={submit}>
          <label htmlFor={id}>Paste your notes. AI turns them into one task.</label>
          <textarea
            id={id}
            rows={7}
            autoFocus
            value={notes}
            aria-invalid={tooLong}
            onChange={(event) => setNotes(event.target.value)}
          />
          {tooLong && (
            <p className="error" role="alert">
              Notes are too long. Shorten them to {MAX_NOTES_LENGTH.toLocaleString('en-GB')} characters or fewer.
            </p>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <footer>
            <button type="button" className="button" onClick={requestClose}>
              Cancel
            </button>
            <button type="submit" className="button button-main" disabled={!canExtract}>
              {loading ? 'Reading your notes' : 'Add task'}
            </button>
          </footer>
        </form>
      )}
    </Modal>
  )
}
