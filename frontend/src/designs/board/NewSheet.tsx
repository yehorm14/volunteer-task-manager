import { useId, useState, type FormEvent } from 'react'
import type { Task, TaskCreate, TaskStatus } from '../../types'
import { MAX_NOTES_LENGTH, useNotesToTask } from '../shared/useAiTools'
import { SheetDialog } from './SheetDialog'
import { TaskFields, type TaskDraft } from './TaskFields'

export type NewSheetKind = 'blank' | 'notes'
export const newSheetLayoutId = (kind: NewSheetKind, status: TaskStatus) => `new-${kind}-${status}`

interface NewSheetProps {
  kind: NewSheetKind
  /** The field a task you write yourself lands in. */
  status: TaskStatus
  create: (data: TaskCreate) => Promise<boolean>
  creating: boolean
  createError: string | null
  onClose: () => void
  /** The notes became a saved task. */
  onExtracted: (task: Task) => void
  returnFocus: () => HTMLElement | null | undefined
}

/** A fresh sheet: write the task yourself, or paste notes and get one written. */
export function NewSheet({ kind, status, create, creating, createError, onClose, onExtracted, returnFocus }: NewSheetProps) {
  const [draft, setDraft] = useState<TaskDraft>({ title: '', description: '' })
  const [titleMissing, setTitleMissing] = useState(false)
  const { notes, setNotes, tooLong, canExtract, extract, loading, error } = useNotesToTask()
  const notesId = useId()

  async function submitDraft(event?: FormEvent) {
    event?.preventDefault()
    if (creating) return
    const title = draft.title.trim()
    if (!title) {
      setTitleMissing(true)
      return
    }
    if (await create({ title, description: draft.description.trim() || undefined, status })) onClose()
  }

  async function submitNotes(event: FormEvent) {
    event.preventDefault()
    const task = await extract()
    if (task) onExtracted(task)
  }

  const dialog = {
    layoutId: newSheetLayoutId(kind, status),
    field: status,
    onClose,
    returnFocus,
  }

  if (kind === 'blank') {
    return (
      <SheetDialog {...dialog} label="New task" unsaved={draft.title.trim() !== '' || draft.description.trim() !== ''}>
        <form onSubmit={submitDraft} noValidate>
          <TaskFields
            draft={draft}
            onChange={(next) => {
              setDraft(next)
              if (next.title.trim()) setTitleMissing(false)
            }}
            onSubmit={() => void submitDraft()}
            titleMissing={titleMissing}
            focusTitle
          />
          <button type="submit" className="button button-ink" disabled={creating}>
            {creating ? 'Adding the task' : 'Add task'}
          </button>
        </form>
        {createError && (
          <p className="error" role="alert">
            {createError}
          </p>
        )}
      </SheetDialog>
    )
  }

  return (
    <SheetDialog {...dialog} label="New task from notes" unsaved={notes.trim() !== ''}>
      <form onSubmit={submitNotes}>
        <h2 className="big-sheet-title">Paste your notes</h2>
        <div className="written">
          <label htmlFor={notesId}>AI turns them into one task and saves it under Pending.</label>
          <textarea
            id={notesId}
            className="written-notes"
            rows={7}
            value={notes}
            data-initial-focus
            aria-invalid={tooLong}
            aria-describedby={tooLong ? `${notesId}-error` : undefined}
            onChange={(event) => setNotes(event.target.value)}
          />
          {tooLong && (
            <p id={`${notesId}-error`} className="error" role="alert">
              Notes are too long. Shorten them to {MAX_NOTES_LENGTH.toLocaleString('en-GB')} characters or fewer.
            </p>
          )}
        </div>
        <button type="submit" className="button button-ink" disabled={!canExtract}>
          {loading ? 'Reading your notes' : 'Make a task'}
        </button>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </SheetDialog>
  )
}
