import { useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { TaskStatus } from '../../../types'
import Pane from '../room/Pane'
import { useLight } from '../room/light'
import Overview, { type OverviewProps } from './Overview'
import { statusOf, useQueue, type StageTask } from './useQueue'

const NEXT_STEP: Record<TaskStatus, { label: string; to: TaskStatus; state: string }> = {
  pending: { label: 'Start task', to: 'in_progress', state: 'Not started' },
  in_progress: { label: 'Finish task', to: 'completed', state: 'In progress' },
  completed: { label: 'Reopen task', to: 'pending', state: 'Finished' },
}

/** Long titles step down in size so the pane keeps its shape. */
export function titleSize(title: string): 'l' | 'm' | 's' {
  if (title.length <= 58) return 'l'
  return title.length <= 110 ? 'm' : 's'
}

interface StageProps extends Pick<OverviewProps, 'onDelete' | 'notice' | 'footer'> {
  tasks: StageTask[]
  queue: ReturnType<typeof useQueue<StageTask>>
  counts: Record<TaskStatus, number>
  /** Left out in the read-only workspace, where the main action is to look at the next task. */
  onMove?: (id: number, status: TaskStatus) => void
  onOpen?: (id: number) => void
  /** Shown when no open task is left. */
  ending: ReactNode
}

/** One task, large, in the middle. The rest of the queue waits underneath it. */
export default function Stage({ tasks, queue, counts, onMove, onOpen, ending, ...overview }: StageProps) {
  const { current, upcoming } = queue
  const [list, setList] = useState<'all' | 'finished' | null>(null)
  const [finishedId, setFinishedId] = useState<number | null>(null)
  const pane = useRef<HTMLElement>(null)
  const total = counts.pending + counts.in_progress + counts.completed
  const undoable = tasks.find((task) => task.id === finishedId && statusOf(task) === 'completed')

  useLight(total === 0 ? 0 : counts.completed / total)

  function show(id: number) {
    queue.show(id)
    pane.current?.focus()
  }

  function step(event: MouseEvent, task: StageTask) {
    // The second half of a double click would land on the task that has just arrived.
    if (event.detail > 1) return
    if (!onMove) return queue.skip(task.id)
    const { to } = NEXT_STEP[statusOf(task)]
    onMove(task.id, to)
    if (to === 'completed') {
      setFinishedId(task.id)
      queue.release()
    } else {
      queue.show(task.id)
    }
  }

  function undo(task: StageTask) {
    onMove?.(task.id, 'in_progress')
    setFinishedId(null)
    show(task.id)
  }

  return (
    <>
      <Pane ref={pane} labelledBy="stage-title">
        {current ? (
          <>
            <div className="stage-text">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={current.id}
                  initial={{ opacity: 0, y: 120, scale: 0.8 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -60, transition: { duration: 0.22 } }}
                  transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
                  style={{ originX: 0, originY: 1 }}
                >
                  <h2 id="stage-title" className="title" data-size={titleSize(current.title)}>
                    {current.title}
                  </h2>
                  {current.description && <p className="stage-detail">{current.description}</p>}
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="actions">
              {(onMove || upcoming.length > 0) && (
                <button type="button" className="button" onClick={(event) => step(event, current)}>
                  {onMove ? NEXT_STEP[statusOf(current)].label : 'Next task'}
                </button>
              )}
              {onMove && upcoming.length > 0 && (
                <button type="button" className="quiet" onClick={() => queue.skip(current.id)}>
                  Skip
                </button>
              )}
              {onOpen && (
                <button type="button" className="quiet" onClick={() => onOpen(current.id)}>
                  Open task
                </button>
              )}
              <p className="stage-state">{NEXT_STEP[statusOf(current)].state}</p>
            </div>
          </>
        ) : (
          ending
        )}
      </Pane>
      <p className="unseen" role="status">
        {current ? `Now showing: ${current.title}` : 'No open tasks left'}
      </p>
      <div className="queue">
        <ol className="queue-next" aria-label="Next in the queue">
          <AnimatePresence mode="popLayout" initial={false}>
            {upcoming.slice(0, 3).map((task) => (
              <motion.li
                key={task.id}
                layout="position"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -110, scale: 1.25, transition: { duration: 0.4 } }}
                transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
                style={{ originX: 0 }}
              >
                <button type="button" onClick={() => show(task.id)}>
                  {task.title}
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
        <div className="queue-side">
          {total > 0 && (
            <button type="button" className="quiet" onClick={() => setList('all')}>
              {total === 1 ? 'See the task' : `All ${total} tasks`}
            </button>
          )}
          <button type="button" className="quiet pile" disabled={counts.completed === 0} onClick={() => setList('finished')}>
            <span className="pile-sheets" aria-hidden="true">
              {tasks
                .filter((task) => statusOf(task) === 'completed')
                .slice(0, 10)
                .map((task, index) => (
                  <i key={task.id} style={{ marginInlineStart: `${(index * 7) % 11}px` }} />
                ))}
            </span>
            {counts.completed} finished
          </button>
          {undoable && onMove && (
            <button type="button" className="quiet" onClick={() => undo(undoable)}>
              Undo finish
            </button>
          )}
        </div>
      </div>
      {list && (
        <Overview startAtFinished={list === 'finished'} tasks={tasks} counts={counts} onShow={show} onClose={() => setList(null)} {...overview} />
      )}
    </>
  )
}
