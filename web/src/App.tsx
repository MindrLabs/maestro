import { useEffect, useId, useRef, useState, type FormEvent } from 'react'

import { Checkbox } from './components/Glow.tsx'
import { ComposerPicker } from './features/ComposerPicker.tsx'
import { Panel } from './features/Panel.tsx'
import { ScoreField } from './features/ScoreField.tsx'
import { translate } from './lib/i18n.ts'
import { IDLE_VIEW, createPerformer, type PanelView } from './lib/performer.ts'
import { loadComposerChoices } from './lib/protocol.ts'
import { SCORE_MESSAGES, isScoreFile, scoreMessageFor } from './lib/score.ts'
import {
  SETTINGS,
  STORED_VALUES,
  readSetting,
  readStoredValue,
  removeStoredValue,
  writeSetting,
  writeStoredValue,
} from './lib/storage.ts'

function readStoredScoreMessage(): string {
  const message = readSetting(SETTINGS.scoreMessage)
  return typeof message === 'string' ? message : ''
}

export function App({ sessionId }: { sessionId: string }) {
  const formRef = useRef<HTMLFormElement>(null)
  const scoreInputRef = useRef<HTMLInputElement>(null)
  const pedalId = useId()
  const [view, setView] = useState<PanelView>(IDLE_VIEW)
  const [performer] = useState(() => createPerformer({ sessionId, onView: setView }))
  const [score, setScore] = useState<File | null>(null)
  const [scoreMessage, setScoreMessage] = useState(readStoredScoreMessage)
  const [composers, setComposers] = useState<string[]>([])
  const [composer, setComposer] = useState<string | null>(null)
  const [composersFailed, setComposersFailed] = useState(false)
  const [boolPedal, setBoolPedal] = useState(() => readSetting(SETTINGS.boolPedal) === true)

  useEffect(() => {
    let active = true

    void readStoredValue(STORED_VALUES.score).then((stored) => {
      if (active && stored instanceof File) {
        setScore((current) => current ?? stored)
      }
    })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const restoring = performer.restore()

    loadComposerChoices()
      .then(({ names, selected }) => {
        const stored = readSetting(SETTINGS.composer)

        setComposers(names)
        setComposer(typeof stored === 'string' && names.includes(stored) ? stored : selected)
        void restoring.then(performer.resume)
      })
      .catch((error: unknown) => {
        console.error(error)
        setComposersFailed(true)
        void restoring.then(performer.showUnreachable)
      })
  }, [performer])

  function showScoreMessage(message: string) {
    setScoreMessage(message)
    writeSetting(SETTINGS.scoreMessage, message)
  }

  function selectScore(file: File | null) {
    setScore(file)
    showScoreMessage(scoreMessageFor(file))
    void (file
      ? writeStoredValue(STORED_VALUES.score, file)
      : removeStoredValue(STORED_VALUES.score))
  }

  function selectComposer(name: string) {
    setComposer(name)
    writeSetting(SETTINGS.composer, name)
  }

  function changeBoolPedal(checked: boolean) {
    setBoolPedal(checked)
    writeSetting(SETTINGS.boolPedal, checked)
  }

  function resetScore() {
    if (scoreInputRef.current) {
      scoreInputRef.current.value = ''
    }

    selectScore(null)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!composer) {
      return
    }

    if (!score || !isScoreFile(score)) {
      if (!score) {
        showScoreMessage(SCORE_MESSAGES.missing)
      }

      scoreInputRef.current?.focus()
      return
    }

    void performer.perform({ score, composer, boolPedal })
  }

  function handleAnotherScore() {
    resetScore()
    performer.showIdle()
    scoreInputRef.current?.focus()
    scoreInputRef.current?.click()
  }

  return (
    <div className="console">
      <form ref={formRef} className="pane pane--form" noValidate onSubmit={handleSubmit}>
        <span className="wordmark">Maestro</span>
        <h1 className="display-xl page-title">{translate('app.title')}</h1>
        <ScoreField
          inputRef={scoreInputRef}
          score={score}
          message={scoreMessage}
          onSelect={selectScore}
        />
        <ComposerPicker
          names={composers}
          selected={composer}
          failed={composersFailed}
          onSelect={selectComposer}
        />
        <div className="options">
          <Checkbox
            id={pedalId}
            label={translate('options.boolPedal')}
            name="bool_pedal"
            checked={boolPedal}
            onChange={(event) => changeBoolPedal(event.target.checked)}
          />
        </div>
      </form>
      <Panel
        view={view}
        canPerform={Boolean(composer)}
        onPerform={() => formRef.current?.requestSubmit()}
        onAnotherScore={handleAnotherScore}
      />
    </div>
  )
}
