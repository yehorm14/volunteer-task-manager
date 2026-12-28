import { useRef, type FormEvent } from 'react'
import type { Task } from '../../types'
import { MAX_NOTES_LENGTH, useNotesToTask } from '../shared/useAiTools'

interface NotesBoxProps {
  onMade: (task: Task) => void
  /** Gets whatever is in the box, so nothing has to be typed twice. */
  onTypeInstead: (notes: string) => void
}

export default function NotesBox({ onMade, onTypeInstead }: NotesBoxProps) {
  const box = useRef<HTMLTextAreaElement>(null)
  const { notes, setNotes, tooLong, canExtract, extract, loading, error } = useNotesToTask()

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!notes.trim()) box.current?.focus()
    const task = await extract()
    if (task) onMade(task)
  }

  const problem = tooLong
    ? `Notes are too long. Shorten them to ${MAX_NOTES_LENGTH.toLocaleString('en-GB')} characters or fewer.`
    : error && `No task was made. ${error} Your notes are still here.`

  return (
    <form className="desk-notes" onSubmit={onSubmit}>
      <label htmlFor="desk-notes">Write or paste notes</label>
      <textarea
        ref={box}
        id="desk-notes"
        className="desk-input"
        rows={4}
        value={notes}
        readOnly={loading}
        aria-describedby="desk-notes-help"
        aria-invalid={tooLong || undefined}
        onChange={(event) => setNotes(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) event.currentTarget.form?.requestSubmit()
        }}
      />
      <p id="desk-notes-help" className="desk-small">
        AI turns them into one task and saves it.
      </p>
      {problem && (
        <p role="alert" className="desk-error">
          {problem}
        </p>
      )}
      <div className="desk-actions">
        <button type="submit" className="desk-button desk-button-make" disabled={!canExtract && notes.trim() !== ''}>
          {loading ? 'Making the task' : 'Make a task'}
        </button>
        <button type="button" className="desk-link" onClick={() => onTypeInstead(notes)}>
          Type it yourself
        </button>
      </div>
    </form>
  )
}
