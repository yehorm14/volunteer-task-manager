import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import SampleWorkspace from './SampleWorkspace'
import StatusChoice from './StatusChoice'
import TaskList from './TaskList'
import TaskText from './TaskText'
import { useExampleDesk } from './useExampleDesk'
import { isWide, useTitle } from './screen'

type ExampleDesk = ReturnType<typeof useExampleDesk>

function GetStarted() {
  return (
    <div className="desk-actions">
      <Link className="desk-button" to="/register">
        Create account
      </Link>
      <SampleWorkspace />
    </div>
  )
}

function NoteToTask({ desk }: { desk: ExampleDesk }) {
  const { madeTask } = desk
  return (
    <section className="desk-hero desk-split">
      <h1 className="desk-display">
        <span>Messy notes</span> <span>become clear tasks.</span>
      </h1>
      <div className="desk-left">
        <p className="desk-note" data-made={desk.made}>
          {desk.notePieces.map(({ words, kept }, index) => (
            <span key={index} data-kept={kept}>
              {words}
            </span>
          ))}
        </p>
        <div>
          <button type="button" className="desk-button desk-button-make" onClick={desk.step}>
            {desk.stepLabel}
          </button>
        </div>
        <p className="desk-small">A prepared example with made-up tasks. No AI runs on this page.</p>
      </div>
      <div className="desk-right">
        <div aria-live="polite">
          {madeTask ? (
            <div className="desk-arrive" key={madeTask.id}>
              <TaskText words={{ title: madeTask.title, description: madeTask.description ?? '' }} />
              <StatusChoice status={madeTask.status} onChange={(status) => desk.setStatus(madeTask.id, status)} />
            </div>
          ) : (
            <p className="desk-title desk-waiting">The task will appear here</p>
          )}
        </div>
        <GetStarted />
      </div>
    </section>
  )
}

function ListAndTask({ desk }: { desk: ExampleDesk }) {
  // As in the app, a phone shows the list or the task, never both.
  const [view, setView] = useState<'list' | 'task'>('list')
  const section = useRef<HTMLElement>(null)
  const { openTask } = desk

  function show(next: 'list' | 'task') {
    if (isWide()) return
    flushSync(() => setView(next))
    section.current?.querySelector<HTMLElement>(next === 'task' ? '.desk-back' : '.desk-row[tabindex="0"]')?.focus()
  }

  return (
    <section className="desk-example desk-split" ref={section} data-view={view}>
      <div className="desk-left">
        <h2 className="desk-heading">Then work down the list</h2>
        <p className="desk-lead">Open a task, change its words, move it along. This one works, so try it.</p>
        <TaskList
          tasks={desk.tasks}
          openId={openTask.id}
          onOpen={(id) => {
            desk.open(id)
            show('task')
          }}
        />
      </div>
      <div className="desk-right">
        <div className="desk-toolbar">
          <button type="button" className="desk-link desk-back" onClick={() => show('list')}>
            All tasks
          </button>
          <StatusChoice status={openTask.status} onChange={(status) => desk.setStatus(openTask.id, status)} />
        </div>
        <TaskText
          key={openTask.id}
          words={{ title: openTask.title, description: openTask.description ?? '' }}
          onChange={(words) => desk.setWords(openTask.id, words)}
        />
      </div>
    </section>
  )
}

export default function Landing() {
  const { token, isLoading } = useAuth()
  const desk = useExampleDesk()
  useTitle('Messy notes become clear tasks')

  if (!isLoading && token) return <Navigate to="/dashboard" replace />

  return (
    <div className="desk desk-landing">
      <header className="desk-top desk-split">
        <div className="desk-left">
          <span className="desk-brand">Volunteer Task Manager</span>
        </div>
        <nav className="desk-right" aria-label="Account">
          <Link className="desk-link" to="/login">
            Sign in
          </Link>
        </nav>
      </header>
      <main>
        <NoteToTask desk={desk} />
        <ListAndTask desk={desk} />
        <section className="desk-start desk-split">
          <div className="desk-left">
            <h2 className="desk-heading">Your turn</h2>
          </div>
          <div className="desk-right">
            <p className="desk-description">
              Made for people who organise volunteers. A task is a title, a description and a status, so there is
              little to fill in. AI only reads your words when you ask it to, and you can type every task yourself.
            </p>
            <GetStarted />
          </div>
        </section>
      </main>
    </div>
  )
}
