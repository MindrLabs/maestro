import { useRef, type KeyboardEvent } from 'react'

import { composerName, translate } from '../lib/i18n.ts'

const ARROW_STEPS: Record<string, number> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
}

const COMPOSER_MESSAGES = {
  loading: translate('composer.loading'),
  failed: translate('composer.failed'),
} as const

interface ComposerPickerProps {
  names: string[]
  selected: string | null
  failed: boolean
  onSelect: (name: string) => void
}

export function ComposerPicker({ names, selected, failed, onSelect }: ComposerPickerProps) {
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([])

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, position: number) {
    const step = ARROW_STEPS[event.key]

    if (!step) {
      return
    }

    event.preventDefault()

    const next = (position + step + names.length) % names.length

    onSelect(names[next])
    buttonsRef.current[next]?.focus()
  }

  return (
    <div className="group">
      <span className="caption" id="composer-label">
        {translate('composer.label')}
      </span>
      {names.length === 0 ? (
        <p className="small composers__message" aria-live="polite">
          {failed ? COMPOSER_MESSAGES.failed : COMPOSER_MESSAGES.loading}
        </p>
      ) : null}
      <div className="composers" role="radiogroup" aria-labelledby="composer-label">
        {names.map((name, position) => {
          const checked = name === selected

          return (
            <button
              key={name}
              ref={(button) => {
                buttonsRef.current[position] = button
              }}
              className="composer"
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              onClick={() => onSelect(name)}
              onKeyDown={(event) => handleKeyDown(event, position)}
            >
              {composerName(name)}
            </button>
          )
        })}
      </div>
    </div>
  )
}
