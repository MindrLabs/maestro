import { useEffect, useRef } from 'react'

import { Button, DangerNotice, Feature, MoreLink } from '../components/Glow.tsx'
import { JOB_IDS, jobName, type JobStatus } from '../lib/protocol.ts'
import { UNREACHABLE_DETAIL, type AudioState, type PanelView, type Run } from '../lib/performer.ts'
import { Player } from './Player.tsx'

interface PanelProps {
  view: PanelView
  canPerform: boolean
  onPerform: () => void
  onAnotherScore: () => void
}

const PANEL_LEADS: Record<PanelView['kind'], string> = {
  idle: '악보를 연주한 MIDI로 바꿔요.',
  running: '연주를 만들고 있어요.',
  done: '연주를 만들었어요.',
  failed: '연주를 만들지 못했어요.',
  unreachable: '연주 서버에 연결하지 못했어요.',
}

function panelLead(view: PanelView): string {
  if (view.kind === 'done' && view.audio.kind === 'rendering') {
    return PANEL_LEADS.running
  }

  return PANEL_LEADS[view.kind]
}

interface PanelButtonProps {
  label: string
  disabled?: boolean
  onClick: () => void
}

function PanelButton({ label, disabled, onClick }: PanelButtonProps) {
  return (
    <div className="panel-action">
      <Button label={label} variant="accent" size="lg" disabled={disabled} onClick={onClick} />
    </div>
  )
}

function IdleBody() {
  return (
    <>
      <Feature
        number="001"
        title="피아노 파트만 남겨요"
        body="피아노 파트만 남기고 나머지 악기를 빼요. 피아노 파트가 없으면 건반 파트를, 건반 파트도 없으면 멜로디 파트를 남겨요."
      />
      <Feature
        number="002"
        title="사람처럼 연주해요"
        body="고른 스타일에 맞춰 VirtuosoNet이 템포, 셈여림, 페달을 붙여요."
        className="feature--ruled"
      />
      <Feature
        number="003"
        title="WAV와 MIDI로 받아요"
        body="끝나면 이 자리에서 연주를 들어 보고 WAV와 MIDI 파일로 받을 수 있어요."
      />
    </>
  )
}

const STATUS_WORDS: Record<JobStatus, string> = {
  waiting: '대기',
  running: '진행 중',
  done: '완료',
}

function JobRow({ name, status }: { name: string; status: JobStatus }) {
  return (
    <li className="job">
      <span className="body">{name}</span>
      <span className="small job__status">
        {status === 'running' ? <span className="gl-dot" /> : null}
        {STATUS_WORDS[status]}
      </span>
    </li>
  )
}

function RunningBody({ run }: { run: Run }) {
  return (
    <>
      <ol className="jobs" aria-live="polite">
        {JOB_IDS.map((job) => (
          <JobRow key={job} name={jobName(job, run.composer)} status={run.jobs[job]} />
        ))}
      </ol>
      <p className="small panel-text">이 창을 닫지 마세요. 악보 길이에 따라 몇 분 걸려요.</p>
    </>
  )
}

function AudioPlayer({ audio, stem }: { audio: AudioState; stem: string }) {
  if (audio.kind === 'ready') {
    return <Player key={audio.url} url={audio.url} levels={audio.levels} title={stem} />
  }

  if (audio.kind === 'failed') {
    return <p className="small panel-text result-player__error">{audio.detail}</p>
  }

  return (
    <p className="small panel-text">
      들어 볼 수 있게 피아노 소리로 바꾸고 있어요. 악보 길이에 따라 걸리는 시간이 달라요.
    </p>
  )
}

interface DoneBodyProps {
  view: Extract<PanelView, { kind: 'done' }>
  onAnotherScore: () => void
}

function DoneBody({ view, onAnotherScore }: DoneBodyProps) {
  const { stem, composer, midiUrl, audio } = view

  return (
    <>
      <div className="result-file">
        <span className="title result-file__name">{stem}</span>
        <span className="small">{`${composer} 스타일로 연주했어요.`}</span>
      </div>
      <div className="result-player">
        <AudioPlayer audio={audio} stem={stem} />
      </div>
      <div className="result-actions">
        {audio.kind === 'ready' ? (
          <Button
            label="WAV 받기"
            variant="inverse"
            size="lg"
            href={audio.url}
            download={`${stem}.wav`}
          />
        ) : null}
        <div className="result-links">
          <MoreLink label="MIDI 받기" href={midiUrl} download={`${stem}.mid`} />
          <MoreLink label="다른 악보 고르기" onClick={onAnotherScore} />
        </div>
      </div>
    </>
  )
}

function PanelBody({ view, onAnotherScore }: Pick<PanelProps, 'view' | 'onAnotherScore'>) {
  switch (view.kind) {
    case 'idle':
      return <IdleBody />
    case 'running':
      return <RunningBody run={view.run} />
    case 'done':
      return <DoneBody view={view} onAnotherScore={onAnotherScore} />
    case 'failed':
      return <DangerNotice status="오류" title={view.detail} body="" />
    case 'unreachable':
      return <p className="small panel-text">{UNREACHABLE_DETAIL}</p>
  }
}

function PanelAction({ view, canPerform, onPerform }: Omit<PanelProps, 'onAnotherScore'>) {
  if (view.kind === 'running') {
    return null
  }

  if (view.kind === 'unreachable') {
    return <PanelButton label="페이지 새로고침" onClick={() => location.reload()} />
  }

  return <PanelButton label="연주 만들기" disabled={!canPerform} onClick={onPerform} />
}

export function Panel({ view, canPerform, onPerform, onAnotherScore }: PanelProps) {
  const leadRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (document.activeElement === document.body) {
      leadRef.current?.focus()
    }
  }, [view.kind])

  return (
    <aside className="pane pane--panel">
      <div className="panel-body">
        <p ref={leadRef} className="lead panel-text" tabIndex={-1} aria-live="polite">
          {panelLead(view)}
        </p>
        <PanelBody view={view} onAnotherScore={onAnotherScore} />
      </div>
      <PanelAction view={view} canPerform={canPerform} onPerform={onPerform} />
    </aside>
  )
}
