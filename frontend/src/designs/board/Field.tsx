import { useDroppable } from '@dnd-kit/core'
import { motion } from 'motion/react'
import { useId, type CSSProperties, type ReactNode } from 'react'
import type { TaskStatus } from '../../types'
import { STATUS_LABELS } from './statuses'

interface FieldProps {
  status: TaskStatus
  count: number | null
  above?: ReactNode
  below?: ReactNode
  children: ReactNode
}

/** One colour of the wall. The number belongs to the field and rolls over when it changes. */
export function Field({ status, count, above, below, children }: FieldProps) {
  const headingId = useId()
  const { setNodeRef } = useDroppable({ id: status })
  const digits = String(count ?? 0).length

  return (
    <section ref={setNodeRef} className={`field on-${status}`} data-field={status} aria-labelledby={headingId}>
      <h2 id={headingId} tabIndex={-1} className="field-head" style={{ '--digits': digits } as CSSProperties}>
        <span className="field-count">
          {count !== null && (
            <motion.span key={count} initial={{ y: '45%' }} animate={{ y: 0 }}>
              {count}
            </motion.span>
          )}
        </span>{' '}
        <span className="field-name">{STATUS_LABELS[status]}</span>
      </h2>
      <motion.div className="field-body" layoutScroll>
        {above}
        <ul className="sheets">{children}</ul>
        {below}
      </motion.div>
    </section>
  )
}
