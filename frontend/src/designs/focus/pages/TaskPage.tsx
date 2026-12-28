import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Task, TaskStatus } from '../../../types'
import { useAuth } from '../../../hooks/useAuth'
import { useCategorise } from '../../shared/useAiTools'
import { useTask } from '../../shared/useTask'
import Pane from '../room/Pane'
import { useLight } from '../room/light'
import DeleteDialog from '../stage/DeleteDialog'
import Notice from '../stage/Notice'
import { titleSize } from '../stage/Stage'
import { statusOf } from '../stage/useQueue'
import { MAX_DESCRIPTION_LENGTH, MAX_TITLE_LENGTH } from '../stage/WriteTask'
import { useWorkspace } from './Workspace'

const STATUS_NAMES: Record<TaskStatus, string> = {
  pending: 'Not started',
  in_progress: 'In progress',
  completed: 'Finished',
}

const Back = () => (
  <Link className="quiet" to="/dashboard">
    Back to tasks
  </Link>
)

function Category({ taskId }: { taskId: number }) {
  const { suggestion, categorise, loading, error } = useCategorise(taskId)
  return (
    <div className="category">
      <button type="button" className="quiet" disabled={loading} onClick={() => void categorise()}>
        {loading ? 'Thinking' : 'Suggest a category'}
      </button>
      <p role="status">{suggestion}</p>
      {error && <Notice text={`No category this time. ${error}`} />}
    </div>
  )
}

function ReadTask({ task }: { task: Task }) {
  return (
    <>
      <div className="message">
        <h1 id="task-title" className="title" data-size={titleSize(task.title)}>
          {task.title}
        </h1>
        {task.description && <p className="stage-detail is-whole">{task.description}</p>}
      </div>
      <div className="actions">
        <Back />
        <p className="stage-state">{STATUS_NAMES[statusOf(task)]}</p>
      </div>
    </>
  )
}

function EditTask({ task, editor }: { task: Task; editor: ReturnType<typeof useTask> }) {
  const [title, setTitle] = useState(task.title)
  const [description, setDescription] = useState(task.description ?? '')
  const [status, setStatus] = useState(statusOf(task))
  const [asking, setAsking] = useState(false)
  const navigate = useNavigate()
  const { queue } = useWorkspace()
  const changed =
    title.trim() !== task.title || description.trim() !== (task.description ?? '') || status !== task.status

  function save(event: FormEvent) {
    event.preventDefault()
    void editor.save({ title: title.trim(), description: description.trim() || null, status })
  }

  async function remove() {
    if (await editor.remove()) {
      queue.release()
      navigate('/dashboard', { replace: true })
    }
  }

  return (
    <form className="edit" onSubmit={save}>
      <h1 id="task-title" className="unseen">
        Edit task: {task.title}
      </h1>
      <textarea
        className="title edit-title"
        data-size={titleSize(title)}
        aria-label="Title"
        rows={1}
        required
        maxLength={MAX_TITLE_LENGTH}
        value={title}
        onChange={(event) => setTitle(event.target.value.replace(/\n/g, ' '))}
      />
      <textarea
        className="stage-detail edit-detail"
        aria-label="Details"
        placeholder="Add details"
        rows={2}
        maxLength={MAX_DESCRIPTION_LENGTH}
        value={description}
        onChange={(event) => setDescription(event.target.value)}
      />
      <Category taskId={task.id} />
      {editor.saveError && <Notice text={editor.saveError} />}
      {editor.deleteError && <Notice text={editor.deleteError} />}
      <div className="actions">
        <button type="submit" className="button" disabled={!changed || title.trim() === '' || editor.saving}>
          {editor.saving ? 'Saving' : 'Save changes'}
        </button>
        <button type="button" className="quiet" disabled={editor.deleting} onClick={() => setAsking(true)}>
          Delete
        </button>
        <Back />
        <label className="status">
          <span className="unseen">Status</span>
          <select value={status} onChange={(event) => setStatus(event.target.value as TaskStatus)}>
            {(Object.keys(STATUS_NAMES) as TaskStatus[]).map((value) => (
              <option key={value} value={value}>
                {STATUS_NAMES[value]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {asking && <DeleteDialog title={task.title} onConfirm={() => void remove()} onClose={() => setAsking(false)} />}
    </form>
  )
}

/** The same stage with one task opened: the words on the glass are the fields. */
export default function TaskPage() {
  const { id } = useParams()
  const { isDemo } = useAuth()
  const { counts, total } = useWorkspace().actions
  const taskId = Number(id)
  const editor = useTask(Number.isInteger(taskId) && taskId > 0 ? taskId : null)
  const { task, isLoading, loadError, retry } = editor

  useLight(total === 0 ? 0 : counts.completed / total)

  if (task) {
    return (
      <Pane labelledBy="task-title">
        {isDemo ? <ReadTask task={task} /> : <EditTask key={task.id} task={task} editor={editor} />}
      </Pane>
    )
  }
  return (
    <Pane labelledBy="task-title">
      <div className="message" role={isLoading ? 'status' : 'alert'}>
        <h1 id="task-title" className="title" data-size="l">
          {isLoading ? 'Opening the task' : 'This task did not open'}
        </h1>
        {!isLoading && <p className="stage-detail">{loadError ?? 'The address does not match a task.'}</p>}
      </div>
      {!isLoading && (
        <div className="actions">
          {loadError && (
            <button type="button" className="button" onClick={retry}>
              Try again
            </button>
          )}
          <Back />
        </div>
      )}
    </Pane>
  )
}
