import { motion } from 'motion/react'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { TaskStatus } from '../../types'

interface SheetDialogProps {
  label: string
  /** The sheet on the wall that this one grows out of. */
  layoutId: string
  /** Its field colours the wall behind the sheet. */
  field: TaskStatus
  /** Something typed is not saved yet: ask before throwing it away. */
  unsaved: boolean
  onClose: () => void
  /** Finds the element to focus once the dialog has gone. */
  returnFocus: () => HTMLElement | null | undefined
  children: ReactNode
}

/** A sheet enlarged over the wall. The browser's own modal dialog keeps the focus inside. */
export function SheetDialog({ label, layoutId, field, unsaved, onClose, returnFocus, children }: SheetDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const focusedBefore = useRef<Element | null>(null)
  const findReturnFocus = useRef(returnFocus)
  const [confirming, setConfirming] = useState(false)

  useLayoutEffect(() => {
    findReturnFocus.current = returnFocus
  })

  // Before paint, so the sheet is measured in its final place and can grow into it.
  useLayoutEffect(() => {
    const element = dialog.current
    if (!element) return
    element.showModal()
    const first = element.querySelector<HTMLElement>('[data-initial-focus]') ?? closeButton.current
    first?.focus()
    return () => {
      element.close()
      findReturnFocus.current()?.focus()
    }
  }, [])

  function requestClose() {
    if (!unsaved) return onClose()
    if (!confirming) focusedBefore.current = document.activeElement
    setConfirming(true)
  }

  function keepWriting() {
    setConfirming(false)
    if (focusedBefore.current instanceof HTMLElement) focusedBefore.current.focus()
  }

  return (
    <dialog
      ref={dialog}
      className="sheet-dialog"
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault()
        requestClose()
      }}
      onKeyDown={(event) => {
        // Handled here too, because a second Escape in a row skips the cancel event.
        if (event.key !== 'Escape') return
        event.preventDefault()
        requestClose()
      }}
    >
      <motion.div
        className={`sheet-dialog-shade on-${field}`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.92 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={requestClose}
      />
      <motion.div className="big-sheet" layoutId={layoutId} layoutCrossfade={false}>
        <motion.div layout="position" className="big-sheet-inner">
          <button ref={closeButton} type="button" className="text-button big-sheet-close" onClick={requestClose}>
            Close
          </button>
          {children}
          {confirming && unsaved && (
            <div className="notice" role="alert">
              <p>Close without saving what you typed?</p>
              <button type="button" className="button button-danger" onClick={onClose}>
                Close without saving
              </button>
              <button type="button" className="text-button" autoFocus onClick={keepWriting}>
                Keep writing
              </button>
            </div>
          )}
        </motion.div>
      </motion.div>
    </dialog>
  )
}
