import { useEffect, useRef, type ReactNode } from 'react'

interface DialogProps {
  labelledBy: string
  className: string
  onClose: () => void
  children: (close: () => void) => ReactNode
}

/** A native modal dialog. Every way out goes through close(), so the browser returns focus. */
export default function Dialog({ labelledBy, className, onClose, children }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) element.showModal()
  }, [])

  function close() {
    dialog.current?.close()
    onClose()
  }

  return (
    <dialog
      ref={dialog}
      className={className}
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        event.preventDefault()
        // React passes on the cancel of a dialog opened from inside this one.
        if (event.target === event.currentTarget) close()
      }}
    >
      {children(close)}
    </dialog>
  )
}
