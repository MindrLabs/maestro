import { useEffect, useId, useRef, useState, type FormEvent } from 'react'

import { Checkbox } from './components/Glow.tsx'
import { ComposerPicker } from './features/ComposerPicker.tsx'
import { Panel } from './features/Panel.tsx'
import { ScoreField } from './features/ScoreField.tsx'
import { IDLE_VIEW, createPerformer, type PanelView } from './lib/performer.ts'
import { loadComposerChoices } from './lib/protocol.ts'
import { SCORE_MESSAGES, isScoreFile, scoreMessageFor } from './lib/score.ts'

export function App({ sessionId }: { sessionId: string }) {
  const formRef = useRef<HTMLFormElement>(null)
  const scoreInputRef = useRef<HTMLInputElement>(null)
  const pedalId = useId()
  const disklavierId = useId()
  const [view, setView] = useState<PanelView>(IDLE_VIEW)
  const [performer] = useState(() => createPerformer({ sessionId, onView: setView }))
  const [score, setScore] = useState<File | null>(null)
  const [scoreMessage, setScoreMessage] = useState('')
  const [composers, setComposers] = useState<string[]>([])
  const [composer, setComposer] = useState<string | null>(null)
  const [composersFailed, setComposersFailed] = useState(false)
  const [boolPedal, setBoolPedal] = useState(false)
  const [disklavier, setDisklavier] = useState(false)

  useEffect(() => {
    loadComposerChoices()
      .then(({ names, selected }) => {
        setComposers(names)
        setComposer(selected)
      })
      .catch((error: unknown) => {
        console.error(error)
        setComposersFailed(true)
        performer.showUnreachable()
      })
  }, [performer])

  function selectScore(file: File | null) {
    setScore(file)
    setScoreMessage(scoreMessageFor(file))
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
        setScoreMessage(SCORE_MESSAGES.missing)
      }

      scoreInputRef.current?.focus()
      return
    }

    void performer.perform({ score, composer, boolPedal, disklavier })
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
        <h1 className="display-xl page-title">Perform</h1>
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
          onSelect={setComposer}
        />
        <div className="options">
          <Checkbox
            id={pedalId}
            label="페달을 밟았는지 뗐는지만 기록하기"
            name="bool_pedal"
            checked={boolPedal}
            onChange={(event) => setBoolPedal(event.target.checked)}
          />
          <Checkbox
            id={disklavierId}
            label="Disklavier로 재생할 MIDI 만들기"
            name="disklavier"
            checked={disklavier}
            onChange={(event) => setDisklavier(event.target.checked)}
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
