import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../../hooks/useAuth'
import { useTasks } from '../../../hooks/useTasks'
import { useNotesToTask } from '../../shared/useAiTools'
import Pane from '../room/Pane'
import Notice from '../stage/Notice'
import Stage from '../stage/Stage'
import WriteTask from '../stage/WriteTask'
import { useWorkspace } from './Workspace'

/** The stage with the coordinator's own tasks on it. */
export default function Tasks() {
  const { isDemo } = useAuth()
  const { tasks, isLoading, error, fetchTasks, hasMore, isLoadingMore, loadMore, loadMoreError } = useTasks()
  const { queue, actions, writing, setWriting, stopWriting } = useWorkspace()
  const { counts, total } = actions
  const draft = useNotesToTask()
  const navigate = useNavigate()

  if (writing && !isDemo) {
    return (
      <WriteTask
        draft={draft}
        create={actions.create}
        creating={actions.creating}
        createError={actions.createError}
        clearCreateError={actions.clearCreateError}
        onCreated={(task) => {
          if (task) queue.show(task.id)
          stopWriting()
        }}
        onCancel={() => {
          actions.clearCreateError()
          stopWriting()
        }}
      />
    )
  }

  if (isLoading && tasks.length === 0) {
    return (
      <Pane labelledBy="stage-title">
        <h1 id="stage-title" className="title" data-size="l" role="status">
          Getting your tasks
        </h1>
      </Pane>
    )
  }

  if (error) {
    return (
      <Pane labelledBy="stage-title">
        <div className="message" role="alert">
          <h1 id="stage-title" className="title" data-size="l">
            Your tasks did not load
          </h1>
          <p className="stage-detail">Check your connection and try again.</p>
        </div>
        <div className="actions">
          <button type="button" className="button" onClick={() => void fetchTasks()}>
            Try again
          </button>
        </div>
      </Pane>
    )
  }

  const loadMoreButton = (className: string) => (
    <button type="button" className={className} disabled={isLoadingMore} onClick={() => void loadMore()}>
      {isLoadingMore ? 'Loading' : 'Load more tasks'}
    </button>
  )
  const writeButton = !isDemo && (
    <button type="button" className="button" onClick={() => setWriting(true)}>
      Write a task
    </button>
  )
  const errors = (
    <>
      {actions.actionError && (
        <Notice text={actions.actionError} action="Dismiss" onAction={actions.dismissActionError} />
      )}
      {loadMoreError && <Notice text={loadMoreError} />}
    </>
  )

  // Open tasks can sit on a page that is not loaded yet, so "finished" is only said when it is true.
  const [endTitle, endDetail] =
    total === 0
      ? ['Nothing to do yet', 'Write the first task, or paste the notes from your last meeting.']
      : hasMore
        ? ['There are more tasks to load', 'Everything loaded so far is finished.']
        : ['Everything is finished', total === 1 ? 'Your one task is done.' : `All ${total} tasks are done.`]

  return (
    <>
      <h1 className="unseen">Tasks</h1>
      {errors}
      <Stage
        tasks={tasks}
        queue={queue}
        counts={counts}
        onMove={isDemo ? undefined : (id, status) => void actions.move(id, status)}
        onDelete={isDemo ? undefined : (id) => void actions.remove(id)}
        onOpen={(id) => {
          queue.show(id)
          navigate(`/tasks/${id}`)
        }}
        notice={errors}
        footer={
          hasMore && (
            <p className="overview-more">
              {tasks.length} of {total} tasks are loaded. {loadMoreButton('quiet')}
            </p>
          )
        }
        ending={
          <>
            <div className="message">
              <h2 id="stage-title" className="title" data-size="xl">
                {endTitle}
              </h2>
              <p className="stage-detail">{endDetail}</p>
            </div>
            <div className="actions">{hasMore ? loadMoreButton('button') : writeButton}</div>
          </>
        }
      />
    </>
  )
}
