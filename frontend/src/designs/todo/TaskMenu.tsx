import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { TaskStatus } from '../../types'
import { TASK_STATUSES } from '../../utils/status'
import { Icon } from './Icon'
import { STATUS_LABELS, statusOf, type ListedTask } from './statuses'

interface TaskMenuProps {
  task: ListedTask
  href?: string
  onMove: (status: TaskStatus) => void
  onDelete?: () => void
}

/** The three-dot menu on every task: edit, move, delete. */
export function TaskMenu({ task, href, onMove, onDelete }: TaskMenuProps) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (!open) return
    const element = menu.current
    element?.querySelector('button')?.focus({ preventScroll: true })
    element?.scrollIntoView?.({ block: 'nearest' })
    const closeOutside = (event: PointerEvent) => {
      if (!element?.contains(event.target as Node) && !button.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [open])

  function close() {
    setOpen(false)
    button.current?.focus()
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'Tab') return setOpen(false)
    if (event.key === 'Escape') return close()
    const items = [...(menu.current?.querySelectorAll('button') ?? [])]
    const here = items.indexOf(document.activeElement as HTMLButtonElement)
    const next = { ArrowDown: here + 1, ArrowUp: here - 1, Home: 0, End: -1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    items[(next + items.length) % items.length]?.focus()
  }

  const pick = (action: () => void) => () => {
    close()
    action()
  }

  return (
    <div className="task-menu" data-open={open || undefined}>
      <button
        ref={button}
        type="button"
        className="icon-button"
        aria-label={`More for ${task.title}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icon name="more" />
      </button>
      {open && (
        <div ref={menu} className="menu" role="menu" aria-label={`More for ${task.title}`} onKeyDown={onKeyDown}>
          {href && (
            <button type="button" role="menuitem" tabIndex={-1} onClick={pick(() => navigate(href, { state: { fromList: true } }))}>
              Edit
            </button>
          )}
          {TASK_STATUSES.filter((status) => status !== statusOf(task)).map((status) => (
            <button key={status} type="button" role="menuitem" tabIndex={-1} onClick={pick(() => onMove(status))}>
              Move to {STATUS_LABELS[status]}
            </button>
          ))}
          {onDelete && (
            <button type="button" role="menuitem" tabIndex={-1} className="danger" onClick={pick(onDelete)}>
              Delete
            </button>
          )}
        </div>
      )}
    </div>
  )
}
