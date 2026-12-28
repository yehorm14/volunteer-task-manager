import { useId } from 'react'

// Match MAX_TITLE_LENGTH and MAX_DESCRIPTION_LENGTH in backend/schemas.py.
const MAX_TITLE_LENGTH = 200
const MAX_DESCRIPTION_LENGTH = 5000

export interface TaskDraft {
  title: string
  description: string
}

interface TaskFieldsProps {
  draft: TaskDraft
  onChange: (draft: TaskDraft) => void
  onSubmit: () => void
  titleMissing: boolean
  focusTitle?: boolean
}

/** Title and description, written straight onto the sheet. */
export function TaskFields({ draft, onChange, onSubmit, titleMissing, focusTitle = false }: TaskFieldsProps) {
  const id = useId()
  return (
    <>
      <div className="written">
        <label htmlFor={`${id}-title`}>Title</label>
        <textarea
          id={`${id}-title`}
          className="written-title"
          rows={1}
          maxLength={MAX_TITLE_LENGTH}
          value={draft.title}
          data-initial-focus={focusTitle || undefined}
          aria-invalid={titleMissing}
          aria-describedby={titleMissing ? `${id}-error` : undefined}
          onChange={(event) => onChange({ ...draft, title: event.target.value.replace(/\n/g, ' ') })}
          onKeyDown={(event) => {
            // A title is one line, so Enter saves as it would in a normal input.
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
            event.preventDefault()
            onSubmit()
          }}
        />
        {titleMissing && (
          <p id={`${id}-error`} className="error" role="alert">
            Write a title first.
          </p>
        )}
      </div>
      <div className="written">
        <label htmlFor={`${id}-description`}>Description (optional)</label>
        <textarea
          id={`${id}-description`}
          rows={3}
          maxLength={MAX_DESCRIPTION_LENGTH}
          value={draft.description}
          onChange={(event) => onChange({ ...draft, description: event.target.value })}
        />
      </div>
    </>
  )
}
