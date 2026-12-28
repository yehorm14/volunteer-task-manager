import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import type { Task } from '../../types'
import { useCategorise } from '../shared/useAiTools'
import { useTask } from '../shared/useTask'
import ConfirmDelete from './ConfirmDelete'
import StatusChoice from './StatusChoice'
import TaskText from './TaskText'
import { toSaved, type TaskWords } from './taskWords'
import { useTitle } from './screen'

function Category({ taskId }: { taskId: number }) {
  const { suggestion, categorise, loading, error } = useCategorise(taskId)
  return (
    <div className="desk-category">
      <button type="button" className="desk-button desk-button-plain" disabled={loading} onClick={categorise}>
        {loading ? 'Reading the task' : 'Suggest a category'}
      </button>
      <p role="status">{suggestion}</p>
      {error && (
        <p role="alert" className="desk-error">
          No category this time. {error}
        </p>
      )}
    </div>
  )
}

interface OpenTaskProps {
  id: number
  /** The same task in the list, when it is loaded there. It is always the newest copy. */
  listed: Task | undefined
  readOnly: boolean
  madeFromNotes: boolean
  /** Unsaved words. They live above this component so that opening another task never loses them. */
  draft: TaskWords | undefined
  onDraft: (draft: TaskWords | undefined) => void
  onDelete: () => void
}

/** Render with key={id}: each task gets its own loading, saving and error state. */
export default function OpenTask({ id, listed, readOnly, madeFromNotes, draft, onDraft, onDelete }: OpenTaskProps) {
  const { task: loaded, loadError, retry, save, saving, saveError } = useTask(id)
  const [saved, setSaved] = useState(false)
  const task = listed ?? loaded
  useTitle(task?.title ?? 'Task')

  const back = (
    <Link className="desk-link desk-back" to="/dashboard">
      All tasks
    </Link>
  )

  if (loadError) {
    return (
      <>
        <div className="desk-toolbar">{back}</div>
        <div role="alert" className="desk-blank">
          <p>{loadError}</p>
          <button type="button" className="desk-button" onClick={retry}>
            Try again
          </button>
        </div>
      </>
    )
  }
  if (!task) {
    return (
      <>
        <div className="desk-toolbar">{back}</div>
        <p role="status" className="desk-small">
          Loading the task
        </p>
      </>
    )
  }

  const stored: TaskWords = { title: task.title, description: task.description ?? '' }
  const words = draft ?? stored
  const canSave = loaded !== null && !saving && words.title.trim() !== ''

  function onWords(next: TaskWords) {
    setSaved(false)
    const unchanged = next.title === stored.title && next.description === stored.description
    onDraft(unchanged ? undefined : next)
  }

  async function saveWords() {
    if (!draft || !canSave) return
    if (await save(toSaved(draft))) {
      onDraft(undefined)
      setSaved(true)
    }
  }

  const message = saved ? 'Saved.' : madeFromNotes && !draft ? 'Made from your notes and saved. Change anything that is not right.' : ''

  return (
    <form
      onSubmit={(event: FormEvent) => {
        event.preventDefault()
        void saveWords()
      }}
    >
      <div className="desk-toolbar">
        {back}
        <StatusChoice
          status={task.status}
          disabled={!loaded}
          onChange={readOnly ? undefined : (status) => void save({ status })}
        />
        {!readOnly && <ConfirmDelete title={task.title} onConfirm={onDelete} />}
      </div>

      <TaskText words={words} onChange={readOnly ? undefined : onWords} onSubmit={saveWords} readOnly={saving} />

      {!readOnly && (
        <>
          <p role="status" className="desk-small desk-message">
            {message}
          </p>
          {saveError && (
            <p role="alert" className="desk-error">
              {saveError}
            </p>
          )}
          {draft && (
            <div className="desk-actions">
              <button type="submit" className="desk-button" disabled={!canSave}>
                {saving ? 'Saving' : 'Save changes'}
              </button>
              <button type="button" className="desk-link" onClick={() => onDraft(undefined)}>
                Undo changes
              </button>
              {words.title.trim() === '' && <p className="desk-error">A task needs a title.</p>}
            </div>
          )}
          <Category taskId={id} />
        </>
      )}
    </form>
  )
}
