import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { useId, useState, type ReactNode } from 'react'
import type { TaskCreate, TaskStatus } from '../../types'
import { TASK_STATUSES } from '../../utils/status'
import { AddTask } from './AddTask'
import { STATUS_LABELS, statusOf, type ListedTask, type StatusCounts } from './statuses'
import { TaskItem, type TaskHandlers } from './TaskItem'

interface BoardViewProps extends TaskHandlers {
  tasks: ListedTask[]
  counts: StatusCounts
  onAdd: (data: TaskCreate) => Promise<unknown>
}

/** Three columns to drag between. Each card has the same menu, so nothing needs a drag. */
export function BoardView({ tasks, counts, onAdd, ...handlers }: BoardViewProps) {
  const [dragged, setDragged] = useState<ListedTask | null>(null)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } })
  )

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={({ active }) => setDragged(tasks.find((task) => task.id === active.id) ?? null)}
      onDragCancel={() => setDragged(null)}
      onDragEnd={({ over }) => {
        setDragged(null)
        const status = over?.id as TaskStatus | undefined
        if (dragged && status && status !== statusOf(dragged)) handlers.onMove(dragged, status)
      }}
    >
      <div className="board">
        {TASK_STATUSES.map((status) => (
          <Column key={status} status={status} count={counts[status]}>
            {!handlers.readOnly && <AddTask status={status} onAdd={onAdd} />}
            <ul className="tasks">
              {tasks
                .filter((task) => statusOf(task) === status)
                .map((task) => (
                  <Card key={task.id} task={task} {...handlers} />
                ))}
            </ul>
          </Column>
        ))}
      </div>
      <DragOverlay dropAnimation={null}>
        {dragged && (
          <ul className="tasks lifted">
            <TaskItem task={dragged} onMove={() => {}} readOnly />
          </ul>
        )}
      </DragOverlay>
    </DndContext>
  )
}

function Column({ status, count, children }: { status: TaskStatus; count: number; children: ReactNode }) {
  const headingId = useId()
  const { setNodeRef, isOver } = useDroppable({ id: status })
  return (
    <section ref={setNodeRef} className="column" data-status={status} data-over={isOver || undefined} aria-labelledby={headingId}>
      <h2 id={headingId}>
        {STATUS_LABELS[status]} <span className="count">{count}</span>
      </h2>
      {children}
    </section>
  )
}

function Card(props: TaskHandlers & { task: ListedTask }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: props.task.id, disabled: props.readOnly })
  return <TaskItem ref={setNodeRef} data-dragging={isDragging || undefined} {...listeners} {...props} />
}
