import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { TaskStatus } from '../../../types'
import { SAMPLE_TASKS } from '../../shared/sampleTasks'
import Stage from '../stage/Stage'
import { useQueue, withStatus, type StageTask } from '../stage/useQueue'
import NotesExample from './NotesExample'
import SampleButton from './SampleButton'

/** The front page opens on the app itself, working on made-up tasks that live only in this component. */
function LiveStage() {
  const [tasks, setTasks] = useState<StageTask[]>(SAMPLE_TASKS)
  const queue = useQueue(tasks)
  const counts: Record<TaskStatus, number> = {
    pending: withStatus(tasks, 'pending').length,
    in_progress: withStatus(tasks, 'in_progress').length,
    completed: withStatus(tasks, 'completed').length,
  }
  return (
    <Stage
      tasks={tasks}
      queue={queue}
      counts={counts}
      onMove={(id, status) => setTasks((all) => all.map((task) => (task.id === id ? { ...task, status } : task)))}
      ending={
        <>
          <div className="message">
            <h2 id="stage-title" className="title" data-size="xl">
              Everything is finished
            </h2>
            <p className="stage-detail">That was the example list. Yours can start with one task.</p>
          </div>
          <div className="actions">
            <Link className="button" to="/register">
              Create account
            </Link>
            <button type="button" className="quiet" onClick={() => setTasks(SAMPLE_TASKS)}>
              Start the example again
            </button>
          </div>
        </>
      }
    />
  )
}

export default function Landing() {
  return (
    <div className="landing">
      <div className="screen">
        <header className="top">
          <Link className="name" to="/">
            <span>
              Volunteer<span className="name-rest"> Task Manager</span>
            </span>
          </Link>
          <nav aria-label="Account">
            <Link className="quiet" to="/login">
              Sign in
            </Link>
            <Link className="quiet" to="/register">
              Create account
            </Link>
          </nav>
        </header>
        <main>
          <div className="offer">
            <h1>A task list for volunteer coordinators that shows you one job at a time.</h1>
            <p>These are example tasks. Finish one and the next moves up.</p>
          </div>
          <LiveStage />
          <NotesExample />
          <section className="start" aria-labelledby="start-title">
            <h2 id="start-title">Start your own list</h2>
            <div className="actions">
              <Link className="button" to="/register">
                Create account
              </Link>
              <SampleButton />
            </div>
            <p>The sample workspace needs no account. You can look at everything in it, but not change it.</p>
          </section>
        </main>
      </div>
    </div>
  )
}
