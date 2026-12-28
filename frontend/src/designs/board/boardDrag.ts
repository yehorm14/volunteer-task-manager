import {
  KeyboardCode,
  pointerWithin,
  rectIntersection,
  type Announcements,
  type CollisionDetection,
  type KeyboardCodes,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core'
import type { TaskStatus } from '../../types'
import { TASK_STATUSES } from '../../utils/status'
import { STATUS_LABELS } from './statuses'

/** Enter stays free to open a task, so only Space picks a sheet up. */
export const keyboardCodes: KeyboardCodes = {
  start: [KeyboardCode.Space],
  cancel: [KeyboardCode.Esc],
  end: [KeyboardCode.Space, KeyboardCode.Enter],
}

/** The pointer decides. A keyboard drag has no pointer, so the sheet's own area does. */
export const detectField: CollisionDetection = (args) => {
  const hits = pointerWithin(args)
  return hits.length > 0 ? hits : rectIntersection(args)
}

/** Left and right arrows jump a whole field at a time. */
export const jumpToField: KeyboardCoordinateGetter = (event, { context, currentCoordinates }) => {
  const step = event.code === KeyboardCode.Right ? 1 : event.code === KeyboardCode.Left ? -1 : 0
  if (step === 0) return undefined
  event.preventDefault()
  const here = TASK_STATUSES.indexOf(context.over?.id as TaskStatus)
  const target = here === -1 ? undefined : TASK_STATUSES[here + step]
  const rect = target && context.droppableRects.get(target)
  const from = context.over?.rect
  if (!rect || !from) return undefined
  return { x: currentCoordinates.x + rect.left - from.left, y: currentCoordinates.y }
}

export const dragInstructions = {
  draggable:
    'Press Space to pick this sheet up. Use the left and right arrow keys to choose a status, Space to drop it, Escape to put it back.',
}

export function dragAnnouncements(titleOf: (id: number) => string): Announcements {
  const field = (id: unknown) => STATUS_LABELS[id as TaskStatus]
  return {
    onDragStart: ({ active }) => `Picked up ${titleOf(Number(active.id))}.`,
    onDragOver: ({ over }) => (over ? `Over ${field(over.id)}.` : 'Not over a status.'),
    onDragEnd: ({ active, over }) =>
      over ? `${titleOf(Number(active.id))} dropped in ${field(over.id)}.` : `${titleOf(Number(active.id))} put back.`,
    onDragCancel: ({ active }) => `${titleOf(Number(active.id))} put back.`,
  }
}
