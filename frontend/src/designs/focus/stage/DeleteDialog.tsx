import Dialog from './Dialog'

interface DeleteDialogProps {
  title: string
  onConfirm: () => void
  onClose: () => void
}

export default function DeleteDialog({ title, onConfirm, onClose }: DeleteDialogProps) {
  return (
    <Dialog className="ask" labelledBy="ask-title" onClose={onClose}>
      {(close) => (
        <>
          <h2 id="ask-title">Delete this task?</h2>
          <p>{title}</p>
          <p>This cannot be undone.</p>
          <div className="actions">
            <button
              type="button"
              className="button"
              onClick={() => {
                close()
                onConfirm()
              }}
            >
              Delete task
            </button>
            <button type="button" className="quiet" onClick={close}>
              Keep it
            </button>
          </div>
        </>
      )}
    </Dialog>
  )
}
