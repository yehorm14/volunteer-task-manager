import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { SAMPLE_TASKS } from '../../shared/sampleTasks'

const NOTES =
  'ok so tuesday meals on wheels, still short two drivers!! must have clean licence + own car. it’s the east side routes, 2 hrs ish each'
const RESULT = SAMPLE_TASKS.find((task) => task.title.includes('meals-on-wheels'))

/** Notes in, one task out. A fixed example: nothing is sent anywhere. */
export default function NotesExample() {
  const [sorted, setSorted] = useState(false)
  if (!RESULT) return null

  return (
    <section className="notes" aria-labelledby="notes-title">
      <div>
        <h2 id="notes-title">AI tidies up your notes</h2>
        <button type="button" className="button" onClick={() => setSorted(!sorted)}>
          {sorted ? 'Show the notes' : 'Turn notes into a task'}
        </button>
      </div>
      <div className="notes-paper" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={sorted ? 'task' : 'notes'}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.25 }}
          >
            {sorted ? (
              <>
                <h3>{RESULT.title}</h3>
                <p>{RESULT.description}</p>
              </>
            ) : (
              <p className="notes-raw">{NOTES}</p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  )
}
