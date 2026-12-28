import { useState } from 'react'
import type { TaskStatus } from '../../types'
import { SAMPLE_TASKS, type SampleTask } from '../shared/sampleTasks'

/** Prepared notes for three sample tasks. The words between asterisks are the ones the task keeps. */
const NOTES = [
  {
    taskId: 5,
    text: 'ok so *tuesday meals on wheels*, still short, *need two drivers*!! *clean licence* this time pls and *their own car*. its the *east side routes*, *2 hrs each* ish. sorry, writing this on the bus',
  },
  {
    taskId: 4,
    text: 'good news the *winter coat drive* is on. *book the church hall*, *first two saturdays in jan*, *9 till 1*. *are there enough tables??* last year was chaos',
  },
  {
    taskId: 7,
    text: '*park clean up* lot need *hi vis vests*, *fifteen*, *mixed sizes*. the last lot cost a fortune so *two quotes before we order* anything',
  },
]

/** The note as pieces, each marked as kept or dropped. */
const pieces = (text: string) => text.split('*').map((words, index) => ({ words, kept: index % 2 === 1 }))

const START = {
  noteIndex: 0,
  made: true,
  openId: 6,
  // The other two tasks join the list once their notes have been turned into tasks.
  tasks: SAMPLE_TASKS.filter((task) => !NOTES.slice(1).some((note) => note.taskId === task.id)),
}

/** The front page's own small desk. Everything stays in this page. */
export function useExampleDesk() {
  const [desk, setDesk] = useState(START)
  const note = NOTES[desk.noteIndex]
  const isLast = desk.noteIndex === NOTES.length - 1

  const change = (id: number, data: Partial<SampleTask>) =>
    setDesk((now) => ({ ...now, tasks: now.tasks.map((task) => (task.id === id ? { ...task, ...data } : task)) }))

  function step() {
    setDesk((now) => {
      if (now.made) return isLast ? START : { ...now, noteIndex: now.noteIndex + 1, made: false }
      const task = SAMPLE_TASKS.filter((sample) => sample.id === note.taskId)
      return { ...now, made: true, tasks: [...task, ...now.tasks] }
    })
  }

  return {
    notePieces: pieces(note.text),
    made: desk.made,
    step,
    stepLabel: !desk.made ? 'Make a task' : isLast ? 'Start again' : 'Try another note',
    madeTask: desk.made ? desk.tasks.find((task) => task.id === note.taskId) : undefined,
    tasks: desk.tasks,
    openTask: desk.tasks.find((task) => task.id === desk.openId) ?? desk.tasks[0],
    open: (id: number) => setDesk((now) => ({ ...now, openId: id })),
    setStatus: (id: number, status: TaskStatus) => change(id, { status }),
    setWords: change,
  }
}
