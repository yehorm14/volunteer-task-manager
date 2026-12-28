import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { DEMO_ENABLED } from '../../services/api'
import type { TaskStatus } from '../../types'
import { SAMPLE_TASKS, type SampleTask } from '../shared/sampleTasks'
import { Board } from './Board'
import { NotesDemo } from './NotesDemo'
import { SampleButton } from './SampleButton'
import { countByField } from './statuses'

// Few enough to fit the first screen. The food bank task arrives later, from the notes.
const FROM_NOTES = SAMPLE_TASKS[0]
const ON_THE_WALL = [4, 5, 2, 7, 3]
const openingTasks = SAMPLE_TASKS.filter((task) => ON_THE_WALL.includes(task.id))

/** The front page is the wall itself, working, with the offer set into it. */
export function Landing() {
  const { token, isLoading } = useAuth()
  const [tasks, setTasks] = useState<SampleTask[]>(openingTasks)
  const [current, setCurrent] = useState<TaskStatus>('pending')

  if (!isLoading && token) return <Navigate to="/dashboard" replace />

  const move = (id: number, status: TaskStatus) =>
    setTasks((before) => before.map((task) => (task.id === id ? { ...task, status } : task)))
  const withoutNotesTask = (list: SampleTask[]) => list.filter((task) => task.id !== FROM_NOTES.id)

  return (
    <main className="landing">
      <section className="opening">
        <nav className="tri opening-top" aria-label="Account">
          <p className="brand on-pending">Volunteer</p>
          <div className="on-in_progress" />
          <div className="on-completed account">
            <Link to="/login">Sign in</Link>
          </div>
        </nav>
        <h1 className="tri headline">
          <span className="on-pending">Move</span>{' '}
          <span className="on-in_progress">it to</span>{' '}
          <span className="on-completed">done.</span>
        </h1>
        <div className="tri offer">
          <p className="on-pending">A task board for people who organise volunteers. Every task is a sheet on the wall.</p>
          <p className="on-in_progress offer-hint">These are example tasks. Move one and the numbers follow.</p>
          <div className="on-completed offer-actions">
            <Link to="/register" className="button button-white">
              Create account
            </Link>
            <SampleButton className="button button-line" />
          </div>
        </div>
        <Board tasks={tasks} counts={countByField(tasks)} onMove={move} current={current} onCurrentChange={setCurrent} />
      </section>
      <NotesDemo
        task={FROM_NOTES}
        onMade={() => setTasks((before) => [FROM_NOTES, ...withoutNotesTask(before)])}
        onReset={() => setTasks(withoutNotesTask)}
      />
      <section className="closing on-completed">
        <h2>Start with one task.</h2>
        <div className="row">
          <Link to="/register" className="button button-white">
            Create account
          </Link>
          <SampleButton className="button button-line" />
        </div>
        {DEMO_ENABLED && <p>The sample is read-only and needs no account. AI is switched off in it.</p>}
      </section>
    </main>
  )
}
