import { useEffect, useRef, useState } from 'react'
import { MAX_NOTES_LENGTH, type useNotesToTask } from '../../shared/useAiTools'
import type { Task, TaskCreate } from '../../../types'
import Pane from '../room/Pane'
import Notice from './Notice'

export const MAX_TITLE_LENGTH = 200
export const MAX_DESCRIPTION_LENGTH = 5000

interface WriteTaskProps {
  /** The draft lives in this hook, so it survives closing the pane. */
  draft: ReturnType<typeof useNotesToTask>
  create: (data: TaskCreate) => Promise<boolean>
  creating: boolean
  createError: string | null
  clearCreateError: () => void
  onCreated: (task?: Task) => void
  onCancel: () => void
}

function splitDraft(text: string) {
  const [first, ...rest] = text.trim().split('\n')
  return { title: first.trim(), description: rest.join('\n').trim() || null }
}

function draftProblem({ title, description }: ReturnType<typeof splitDraft>): string | null {
  if (title === '') return 'Write something first.'
  if (title.length > MAX_TITLE_LENGTH) {
    return `The first line is the title and can hold ${MAX_TITLE_LENGTH} characters. Break it into two lines, or let the AI write the task.`
  }
  if (description && description.length > MAX_DESCRIPTION_LENGTH) {
    return `The details can hold ${MAX_DESCRIPTION_LENGTH} characters.`
  }
  return null
}

/** One field for both ways in: written as a task, or pasted as notes for the AI to sort out. */
export default function WriteTask(props: WriteTaskProps) {
  const { draft, create, creating, createError, clearCreateError, onCreated, onCancel } = props
  const [problem, setProblem] = useState<string | null>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const busy = creating || draft.loading

  useEffect(() => field.current?.focus(), [])

  async function add() {
    const data = splitDraft(draft.notes)
    const found = draftProblem(data)
    setProblem(found)
    if (found) return field.current?.focus()
    if (await create({ ...data, status: 'pending' })) {
      draft.setNotes('')
      onCreated()
    }
  }

  async function extract() {
    clearCreateError()
    setProblem(draft.notes.trim() === '' ? 'Paste your notes first.' : null)
    const task = await draft.extract()
    if (task) onCreated(task)
  }

  const error =
    problem ??
    (draft.tooLong ? `Notes can hold ${MAX_NOTES_LENGTH} characters.` : null) ??
    createError ??
    (draft.error && `The notes were not turned into a task. ${draft.error}`)

  return (
    <Pane labelledBy="write-title">
      <form
        className="write"
        onSubmit={(event) => {
          event.preventDefault()
          void add()
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && !busy) onCancel()
        }}
      >
        <h1 id="write-title" className="write-label">
          <label htmlFor="write-field">What needs doing?</label>
        </h1>
        <textarea
          id="write-field"
          ref={field}
          className="write-field"
          aria-describedby="write-hint"
          readOnly={busy}
          value={draft.notes}
          onChange={(event) => {
            draft.setNotes(event.target.value)
            setProblem(null)
          }}
        />
        <p id="write-hint" className="hint">
          The first line is the title, the rest is the details. With messy notes, let the AI write the task.
        </p>
        {error && <Notice text={error} />}
        <div className="actions">
          <button type="submit" className="button" disabled={busy}>
            {creating ? 'Adding' : 'Add task'}
          </button>
          <button type="button" className="quiet" disabled={busy} onClick={() => void extract()}>
            {draft.loading ? 'Reading your notes' : 'Turn notes into a task'}
          </button>
          <button type="button" className="quiet" disabled={busy} onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>
    </Pane>
  )
}
