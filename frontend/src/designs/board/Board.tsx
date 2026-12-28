import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { useReducedMotion } from 'motion/react'
import { useRef, useState, type ReactNode } from 'react'
import type { TaskStatus } from '../../types'
import { TASK_STATUSES } from '../../utils/status'
import { detectField, dragAnnouncements, dragInstructions, jumpToField, keyboardCodes } from './boardDrag'
import { Field } from './Field'
import { FieldSwitch } from './FieldSwitch'
import { Sheet, SheetFace, type SheetTask } from './Sheet'
import { STATUS_LABELS, fieldOf, type StatusCounts } from './statuses'
import { useIsNarrow } from './useIsNarrow'

interface BoardProps {
  tasks: SheetTask[]
  /** Null while the first load is running. */
  counts: StatusCounts | null
  onMove: (id: number, status: TaskStatus) => void
  onDelete?: (id: number) => void
  taskHref?: (id: number) => string
  readOnly?: boolean
  /** Hangs above or below the sheets of one field. */
  above?: Partial<Record<TaskStatus, ReactNode>>
  below?: Partial<Record<TaskStatus, ReactNode>>
  /** Told which field fills the screen on a phone. */
  current: TaskStatus
  onCurrentChange: (status: TaskStatus) => void
}

export function Board(props: BoardProps) {
  const { tasks, counts, onMove, onDelete, taskHref, readOnly = false, above, below, current, onCurrentChange } = props
  const [drag, setDrag] = useState<{ id: number; over: TaskStatus | null } | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const scroller = useRef<HTMLDivElement>(null)
  const reducedMotion = useReducedMotion()
  const isNarrow = useIsNarrow()
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { keyboardCodes, coordinateGetter: jumpToField })
  )

  const titleOf = (id: number) => tasks.find((task) => task.id === id)?.title ?? 'The task'
  const dragged = drag && tasks.find((task) => task.id === drag.id)
  // While a sheet is in the air, its gap already sits in the field it would land in.
  const shownField = (task: SheetTask) => (drag?.id === task.id && drag.over) || fieldOf(task.status)

  function focusField(status: TaskStatus) {
    scroller.current?.querySelector<HTMLElement>(`[data-field="${status}"] h2`)?.focus()
  }

  function moveByButton(task: SheetTask, status: TaskStatus) {
    onMove(task.id, status)
    setAnnouncement(`${task.title} moved to ${STATUS_LABELS[status]}.`)
    focusField(fieldOf(task.status))
  }

  function deleteByButton(task: SheetTask) {
    onDelete?.(task.id)
    setAnnouncement(`${task.title} deleted.`)
    focusField(fieldOf(task.status))
  }

  function drop({ active, over }: DragEndEvent) {
    setDrag(null)
    const task = tasks.find((candidate) => candidate.id === active.id)
    const status = over?.id as TaskStatus | undefined
    if (task && status && status !== fieldOf(task.status)) onMove(task.id, status)
  }

  function showField(status: TaskStatus) {
    const field = scroller.current?.querySelector<HTMLElement>(`[data-field="${status}"]`)
    if (field) scroller.current?.scrollTo({ left: field.offsetLeft, behavior: reducedMotion ? 'auto' : 'smooth' })
  }

  function trackField() {
    const element = scroller.current
    if (!element || !isNarrow) return
    const status = TASK_STATUSES[Math.round(element.scrollLeft / element.clientWidth)]
    if (status && status !== current) onCurrentChange(status)
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={detectField}
      accessibility={{ announcements: dragAnnouncements(titleOf), screenReaderInstructions: dragInstructions }}
      onDragStart={({ active }) => setDrag({ id: Number(active.id), over: null })}
      onDragOver={({ active, over }) => setDrag({ id: Number(active.id), over: (over?.id as TaskStatus) ?? null })}
      onDragEnd={drop}
      onDragCancel={() => setDrag(null)}
    >
      <div className="board" ref={scroller} onScroll={trackField}>
        {TASK_STATUSES.map((status) => (
          <Field
            key={status}
            status={status}
            count={counts?.[status] ?? null}
            above={above?.[status]}
            below={below?.[status]}
          >
            {tasks
              .filter((task) => shownField(task) === status)
              .map((task) => (
                <Sheet
                  key={task.id}
                  task={task}
                  href={taskHref?.(task.id)}
                  readOnly={readOnly}
                  canDrag={!readOnly && !isNarrow}
                  onMove={(to) => moveByButton(task, to)}
                  onDelete={onDelete && (() => deleteByButton(task))}
                />
              ))}
          </Field>
        ))}
      </div>
      <FieldSwitch counts={counts} current={current} onSelect={showField} />
      <DragOverlay dropAnimation={reducedMotion ? null : undefined}>
        {dragged && <SheetFace task={dragged} />}
      </DragOverlay>
      <p className="visually-hidden" role="status">
        {announcement}
      </p>
    </DndContext>
  )
}
