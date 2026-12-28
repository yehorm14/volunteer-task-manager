import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import type { SampleTask } from '../shared/sampleTasks'

const EXAMPLE_NOTES =
  'ok so saturday is on!! someone needs to ring the food bank about the collection, i still don’t know how many of us are coming or when we drop it all off'
const EXAMPLE_CATEGORY = 'Communication: someone needs to be contacted.'

interface NotesDemoProps {
  task: SampleTask
  onMade: () => void
  onReset: () => void
}

/** A fixed example of both AI helpers. The task it makes really lands on the wall above. */
export function NotesDemo({ task, onMade, onReset }: NotesDemoProps) {
  const [step, setStep] = useState<'notes' | 'task' | 'category'>('notes')
  // Each step replaces the pressed button, so the next one takes the focus. Not on page load.
  const [started, setStarted] = useState(false)

  return (
    <section className="notes-demo on-pending">
      <div>
        <h2>
          <span>Notes in.</span>{' '}
          <span>Task out.</span>
        </h2>
        <p>
          Paste messy notes. AI writes one task and puts it under Pending. It can suggest a category too.
        </p>
      </div>
      <motion.div className="notes-sheet" layout>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step === 'notes' ? 'notes' : 'task'}
            layout="position"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            {step === 'notes' ? (
              <>
                <p className="notes-text">{EXAMPLE_NOTES}</p>
                <button
                  type="button"
                  className="button button-ink"
                  autoFocus={started}
                  onClick={() => {
                    setStarted(true)
                    setStep('task')
                    onMade()
                  }}
                >
                  Make a task
                </button>
              </>
            ) : (
              <>
                <div role="status">
                  <h3>{task.title}</h3>
                  <p>{task.description}</p>
                  {step === 'category' && <p className="notes-category">{EXAMPLE_CATEGORY}</p>}
                </div>
                <div className="row">
                  {step === 'task' && (
                    <button type="button" className="button button-ink" autoFocus onClick={() => setStep('category')}>
                      Suggest a category
                    </button>
                  )}
                  <button
                    key={step}
                    type="button"
                    className="text-button"
                    autoFocus={step === 'category'}
                    onClick={() => {
                      setStep('notes')
                      onReset()
                    }}
                  >
                    Back to the notes
                  </button>
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </motion.div>
      <p className="notes-label">This example is fixed. With an account you paste your own notes.</p>
    </section>
  )
}
