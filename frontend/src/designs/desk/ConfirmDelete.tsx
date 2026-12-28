import { useId, useRef } from 'react'

/** The button and its question. The native dialog keeps focus inside and hands it back on close. */
export default function ConfirmDelete({ title, onConfirm }: { title: string; onConfirm: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const keep = useRef<HTMLButtonElement>(null)
  const headingId = useId()

  function ask() {
    dialog.current?.showModal()
    keep.current?.focus()
  }

  return (
    <>
      <button type="button" className="desk-link" onClick={ask}>
        Delete
      </button>
      <dialog ref={dialog} className="desk-dialog" aria-labelledby={headingId}>
        <h2 id={headingId}>Delete this task?</h2>
        <p>“{title}” will be gone for good.</p>
        <div className="desk-actions">
          <button
            type="button"
            className="desk-button"
            onClick={() => {
              dialog.current?.close()
              onConfirm()
            }}
          >
            Delete task
          </button>
          <button type="button" className="desk-link" ref={keep} onClick={() => dialog.current?.close()}>
            Keep it
          </button>
        </div>
      </dialog>
    </>
  )
}
