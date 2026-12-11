import { useState, type DragEvent, type RefObject } from 'react'

import { classes } from '../components/classes.ts'
import { translate } from '../lib/i18n.ts'
import { SCORE_ACCEPT, SCORE_MESSAGES } from '../lib/score.ts'

interface ScoreFieldProps {
  inputRef: RefObject<HTMLInputElement>
  score: File | null
  message: string
  onSelect: (file: File | null) => void
}

export function ScoreField({ inputRef, score, message, onSelect }: ScoreFieldProps) {
  const [isOver, setIsOver] = useState(false)
  const selected = Boolean(score)

  function handleDragOver(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault()
    setIsOver(true)
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault()
    setIsOver(false)

    const input = inputRef.current

    if (input) {
      input.files = event.dataTransfer.files
    }

    onSelect(event.dataTransfer.files[0] ?? null)
  }

  return (
    <div className="group">
      <span className="caption" id="score-label">
        {translate('score.label')}
      </span>
      <label
        className={classes(
          'score-drop',
          selected && 'score-drop--selected',
          message && 'score-drop--error',
          isOver && 'score-drop--over',
        )}
        htmlFor="score-input"
        onDragOver={handleDragOver}
        onDragLeave={() => setIsOver(false)}
        onDrop={handleDrop}
      >
        <input
          ref={inputRef}
          className="score-drop__input"
          id="score-input"
          name="score"
          type="file"
          accept={SCORE_ACCEPT}
          aria-labelledby="score-label"
          aria-describedby="score-message"
          aria-invalid={message ? 'true' : 'false'}
          onChange={(event) => onSelect(event.target.files?.[0] ?? null)}
        />
        <span className="score-drop__name body">
          {score ? score.name : SCORE_MESSAGES.placeholder}
        </span>
        {selected ? (
          <svg className="score-drop__icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 8h15" />
            <path d="M15 4l4 4-4 4" />
            <path d="M20 16H5" />
            <path d="M9 12l-4 4 4 4" />
          </svg>
        ) : (
          <svg className="score-drop__icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 14v6h16v-6" />
            <path d="M12 16V4" />
            <path d="M7 9l5-5 5 5" />
          </svg>
        )}
      </label>
      <p className="score-message small" id="score-message">
        {message}
      </p>
    </div>
  )
}
