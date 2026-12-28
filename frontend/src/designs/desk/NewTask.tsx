import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import type { TaskCreate, TaskStatus } from '../../types'
import StatusChoice from './StatusChoice'
import TaskText from './TaskText'
import { useTitle } from './screen'
import { toSaved, type TaskWords } from './taskWords'

interface NewTaskProps {
  words: TaskWords
  onWords: (words: TaskWords) => void
  onCreate: (data: TaskCreate) => Promise<void>
  creating: boolean
  error: string | null
}

/** A blank task in the same place and shape as an open one. */
export default function NewTask({ words, onWords, onCreate, creating, error }: NewTaskProps) {
  const [status, setStatus] = useState<TaskStatus>('pending')
  const ready = words.title.trim() !== '' && !creating
  useTitle('New task')

  async function submit() {
    if (ready) await onCreate({ ...toSaved(words), status })
  }

  return (
    <form
      onSubmit={(event: FormEvent) => {
        event.preventDefault()
        void submit()
      }}
    >
      <div className="desk-toolbar">
        <StatusChoice status={status} onChange={setStatus} />
      </div>
      <TaskText words={words} onChange={onWords} onSubmit={submit} readOnly={creating} autoFocus />
      {error && (
        <p role="alert" className="desk-error">
          {error}
        </p>
      )}
      <div className="desk-actions">
        <button type="submit" className="desk-button" disabled={!ready}>
          {creating ? 'Saving' : 'Save task'}
        </button>
        <Link className="desk-link" to="/dashboard">
          Cancel
        </Link>
      </div>
    </form>
  )
}
