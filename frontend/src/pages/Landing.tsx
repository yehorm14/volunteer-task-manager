import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import type { TaskStatus } from '../types'
import { SAMPLE_TASKS } from '../utils/sampleTasks'
import { AddTask } from '../components/tasks/AddTask'
import { ListView } from '../components/tasks/ListView'
import { SampleButton } from '../components/auth/SampleButton'
import { countByStatus, type ListedTask } from '../utils/status'

/** The front page: what it is, and the real list to try with example tasks. */
export function Landing() {
  const { token, isLoading } = useAuth()
  const [tasks, setTasks] = useState<ListedTask[]>(() => SAMPLE_TASKS.filter((task) => task.id < 6))

  if (!isLoading && token) return <Navigate to="/dashboard" replace />

  const move = (moved: ListedTask, status: TaskStatus) =>
    setTasks((before) => before.map((task) => (task.id === moved.id ? { ...task, status } : task)))

  return (
    <div className="landing">
      <header>
        <p className="brand">Volunteer</p>
        <nav aria-label="Account">
          <Link to="/login">Sign in</Link>
          <Link to="/register" className="button">
            Create account
          </Link>
        </nav>
      </header>
      <main>
        <div className="pitch">
          <h1>A to-do list for people who organise volunteers</h1>
          <p>Add what needs doing, tick it off, and see what’s left. Paste messy notes and AI writes the task for you.</p>
          <div className="row">
            <Link to="/register" className="button button-main">
              Create account
            </Link>
            <SampleButton className="button" />
          </div>
        </div>
        <section className="try" aria-labelledby="try-heading">
          <h2 id="try-heading">Try it with these example tasks</h2>
          <AddTask
            status="pending"
            canPickStatus
            onAdd={async ({ title, description = null, status = 'pending' }) =>
              setTasks((before) => [{ id: Date.now(), title, description, status }, ...before])
            }
          />
          <ListView
            tasks={tasks}
            counts={countByStatus(tasks)}
            show={null}
            readOnly={false}
            onMove={move}
            onDelete={(gone) => setTasks((before) => before.filter((task) => task.id !== gone.id))}
          />
        </section>
      </main>
    </div>
  )
}
