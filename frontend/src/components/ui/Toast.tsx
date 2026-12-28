import { useEffect } from 'react'

export interface ToastMessage {
  text: string
  undo?: () => void
}

const VISIBLE_MS = 7000

/** Says what just happened, with a way back. The live region stays mounted so it is read out. */
export function Toast({ message, onClose }: { message: ToastMessage | null; onClose: () => void }) {
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(onClose, VISIBLE_MS)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart only for a new message
  }, [message])

  return (
    <div className="toast-area" role="status">
      {message && (
        <div className="toast">
          <p>{message.text}</p>
          {message.undo && (
            <button
              type="button"
              onClick={() => {
                message.undo?.()
                onClose()
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  )
}
