import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from './Icon'

interface ModalProps {
  title: string
  /** Something typed is not saved yet: ask before throwing it away. */
  unsaved?: boolean
  onClose: () => void
  children: ReactNode | ((requestClose: () => void) => ReactNode)
}

/** The browser's own modal dialog keeps the focus inside and gives it back on closing. */
export function Modal({ title, unsaved = false, onClose, children }: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const pressedOutside = useRef(false)
  const titleId = useId()
  const [asking, setAsking] = useState(false)

  useLayoutEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  function requestClose() {
    if (unsaved) setAsking(true)
    else onClose()
  }

  return (
    <dialog
      ref={dialog}
      className="modal"
      aria-labelledby={titleId}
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
      // Only a press that starts and ends on the backdrop closes it, so selecting text never does.
      onPointerDown={(event) => (pressedOutside.current = event.target === dialog.current)}
      onClick={(event) => event.target === dialog.current && pressedOutside.current && requestClose()}
    >
      <div className="modal-body">
        <header>
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="icon-button" aria-label="Close" onClick={requestClose}>
            <Icon name="close" />
          </button>
        </header>
        {typeof children === 'function' ? children(requestClose) : children}
        {asking && unsaved && (
          <div className="ask" role="alert">
            <p>Discard what you changed?</p>
            <button type="button" className="button" autoFocus onClick={() => setAsking(false)}>
              Keep editing
            </button>
            <button type="button" className="button button-danger" onClick={onClose}>
              Discard
            </button>
          </div>
        )}
      </div>
    </dialog>
  )
}
