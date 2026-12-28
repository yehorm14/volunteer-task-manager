import { Modal } from '../ui/Modal'
import type { ListedTask } from '../../utils/status'

interface DeleteDialogProps {
  task: ListedTask
  onClose: () => void
  onConfirm: () => void
}

/** The server cannot bring a task back, so this asks first instead of offering Undo. */
export function DeleteDialog({ task, onClose, onConfirm }: DeleteDialogProps) {
  return (
    <Modal title="Delete this task?" onClose={onClose}>
      <p className="reading">{task.title}</p>
      <p>You can’t get it back.</p>
      <footer>
        <button type="button" className="button" autoFocus onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="button button-danger" onClick={onConfirm}>
          Delete
        </button>
      </footer>
    </Modal>
  )
}
