import { useId, useRef, useState, type FormEvent } from 'react'
import type { Task, TaskStatus } from '../../types'
import { TASK_STATUSES } from '../../utils/status'
import { useCategorise } from '../shared/useAiTools'
import { useTask } from '../shared/useTask'
import { sheetLayoutId } from './Sheet'
import { SheetDialog } from './SheetDialog'
import { STATUS_LABELS, fieldOf } from './statuses'
import { TaskFields, type TaskDraft } from './TaskFields'

interface TaskSheetProps {
  /** Null when the address does not hold a usable task number. */
  id: number | null
  /** The same task on the wall, shown until the full one has loaded. */
  onWall?: Task
  readOnly: boolean
  fromNotes: boolean
  onClose: () => void
  returnFocus: () => HTMLElement | null | undefined
}

export function TaskSheet({ id, onWall, readOnly, fromNotes, onClose, returnFocus }: TaskSheetProps) {
  const { task: loaded, isLoading, loadError, retry, save, saving, saveError, remove, deleting, deleteError } = useTask(id)
  const formId = useId()
  const [draft, setDraft] = useState<TaskDraft | null>(null)
  const [titleMissing, setTitleMissing] = useState(false)
  const [justSaved, setJustSaved] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [keptTask, setKeptTask] = useState(false)
  const saveResult = useRef<HTMLSpanElement>(null)

  const task = loadError ? null : (loaded ?? onWall)
  // The list changes first, so its status is the newest one.
  const status = onWall?.status ?? task?.status ?? 'pending'
  const saved: TaskDraft = { title: task?.title ?? '', description: task?.description ?? '' }
  const written = draft ?? saved
  const unsaved = written.title !== saved.title || written.description !== saved.description

  function write(next: TaskDraft) {
    setDraft(next)
    setJustSaved(false)
    if (next.title.trim()) setTitleMissing(false)
  }

  async function saveDraft(event?: FormEvent) {
    event?.preventDefault()
    if (!loaded || !unsaved || saving) return
    const title = written.title.trim()
    if (!title) {
      setTitleMissing(true)
      return
    }
    if (await save({ title, description: written.description.trim() || null })) {
      setDraft(null)
      setJustSaved(true)
      // The Save button goes away, so its focus moves to the result.
      saveResult.current?.focus()
    }
  }

  function moveTo(status: TaskStatus) {
    setJustSaved(false)
    void save({ status })
  }

  function keepTask() {
    setKeptTask(true)
    setConfirmingDelete(false)
  }

  async function deleteTask() {
    if (await remove()) onClose()
  }

  return (
    <SheetDialog
      label={task ? `Task: ${task.title}` : 'Task'}
      layoutId={id === null ? 'sheet-missing' : sheetLayoutId(id)}
      field={fieldOf(status)}
      unsaved={unsaved}
      onClose={onClose}
      returnFocus={returnFocus}
    >
      {!task && isLoading && <p role="status">Loading the task</p>}
      {!task && !isLoading && (
        <div role="alert">
          <h2 className="big-sheet-title">This task did not open</h2>
          <p>{loadError ?? 'Task not found or you do not have access.'}</p>
          {id !== null && (
            <button type="button" className="button button-ink" onClick={retry}>
              Try again
            </button>
          )}
        </div>
      )}
      {task && readOnly && (
        <>
          <h2 className="big-sheet-title">{task.title}</h2>
          <p className="big-sheet-text">{task.description ?? 'No description.'}</p>
          <p>Status: {STATUS_LABELS[fieldOf(task.status)]}</p>
        </>
      )}
      {task && !readOnly && (
        <>
          {fromNotes && <p role="status">Saved from your notes. Check that it says what you meant.</p>}
          <form id={formId} onSubmit={saveDraft} noValidate>
            <TaskFields draft={written} onChange={write} onSubmit={() => void saveDraft()} titleMissing={titleMissing} />
          </form>
          <StatusPicker status={status} onPick={moveTo} />
          <Category taskId={task.id} />
          {saveError && (
            <p className="error" role="alert">
              {saveError}
            </p>
          )}
          <div className="row big-sheet-end">
            {confirmingDelete ? (
              <>
                <p>Delete this task for good?</p>
                <button type="button" className="button button-danger" disabled={deleting} onClick={deleteTask}>
                  {deleting ? 'Deleting' : 'Delete for good'}
                </button>
                <button type="button" className="text-button" autoFocus onClick={keepTask}>
                  Keep it
                </button>
              </>
            ) : (
              <>
                {unsaved && (
                  <button type="submit" form={formId} className="button button-ink" disabled={saving}>
                    {saving ? 'Saving' : 'Save changes'}
                  </button>
                )}
                <span ref={saveResult} role="status" tabIndex={-1}>
                  {justSaved && !unsaved ? 'Saved' : ''}
                </span>
                <button
                  type="button"
                  className="text-button big-sheet-delete"
                  autoFocus={keptTask}
                  onClick={() => setConfirmingDelete(true)}
                >
                  Delete task
                </button>
              </>
            )}
          </div>
          {deleteError && (
            <p className="error" role="alert">
              {deleteError}
            </p>
          )}
        </>
      )}
    </SheetDialog>
  )
}

function StatusPicker({ status, onPick }: { status: string; onPick: (status: TaskStatus) => void }) {
  return (
    <div className="status-picker" role="group" aria-label="Status">
      {TASK_STATUSES.map((option) => (
        <button
          key={option}
          type="button"
          className={`on-${option}`}
          aria-pressed={option === status}
          onClick={() => option !== status && onPick(option)}
        >
          {STATUS_LABELS[option]}
        </button>
      ))}
    </div>
  )
}

function Category({ taskId }: { taskId: number }) {
  const { suggestion, categorise, loading, error } = useCategorise(taskId)
  return (
    <div className="category">
      <button type="button" className="button button-line" disabled={loading} onClick={categorise}>
        {loading ? 'Reading the task' : 'Suggest a category'}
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
