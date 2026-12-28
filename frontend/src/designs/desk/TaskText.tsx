import type { ComponentProps, KeyboardEvent } from 'react'
import { MAX_DESCRIPTION_LENGTH, MAX_TITLE_LENGTH, type TaskWords } from './taskWords'

/** A text area that is always as tall as its text: a hidden copy in CSS sets the height. */
function GrowingField({ value, className, ...rest }: ComponentProps<'textarea'> & { value: string }) {
  return (
    <div className={`desk-grow ${className ?? ''}`} data-value={value || rest.placeholder}>
      <textarea rows={1} value={value} {...rest} />
    </div>
  )
}

interface TaskTextProps {
  words: TaskWords
  /** Leave out to show the text without fields. */
  onChange?: (words: TaskWords) => void
  onSubmit?: () => void
  readOnly?: boolean
  autoFocus?: boolean
}

/** The task itself, at reading size. The words are the form: click them and type. */
export default function TaskText({ words, onChange, onSubmit, readOnly, autoFocus }: TaskTextProps) {
  if (!onChange) {
    return (
      <>
        <h2 className="desk-title">{words.title}</h2>
        {words.description && <p className="desk-description">{words.description}</p>}
      </>
    )
  }

  function submitOn(event: KeyboardEvent, isSubmitKey: boolean) {
    if (event.key !== 'Enter' || !isSubmitKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    onSubmit?.()
  }

  return (
    <>
      <GrowingField
        className="desk-title"
        aria-label="Title"
        placeholder="What needs doing?"
        value={words.title}
        maxLength={MAX_TITLE_LENGTH}
        readOnly={readOnly}
        autoFocus={autoFocus}
        onChange={(event) => onChange({ ...words, title: event.target.value.replace(/\n/g, ' ') })}
        onKeyDown={(event) => submitOn(event, true)}
      />
      <GrowingField
        className="desk-description"
        aria-label="Description"
        placeholder="Add a description"
        value={words.description}
        maxLength={MAX_DESCRIPTION_LENGTH}
        readOnly={readOnly}
        onChange={(event) => onChange({ ...words, description: event.target.value })}
        onKeyDown={(event) => submitOn(event, event.metaKey || event.ctrlKey)}
      />
    </>
  )
}
