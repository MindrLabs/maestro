import { useEffect, useRef } from 'react'

import { Button, DangerNotice, Feature, MoreLink } from '../components/Glow.tsx'
import { composerName, translate } from '../lib/i18n.ts'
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
  idle: translate('panel.lead.idle'),
  running: translate('panel.lead.running'),
  done: translate('panel.lead.done'),
  failed: translate('panel.lead.failed'),
  unreachable: translate('panel.lead.unreachable'),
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
        title={translate('panel.feature.keep.title')}
        body={translate('panel.feature.keep.body')}
      />
      <Feature
        number="002"
        title={translate('panel.feature.perform.title')}
        body={translate('panel.feature.perform.body')}
        className="feature--ruled"
      />
      <Feature
        number="003"
        title={translate('panel.feature.download.title')}
        body={translate('panel.feature.download.body')}
      />
    </>
  )
}

const STATUS_WORDS: Record<JobStatus, string> = {
  waiting: translate('job.status.waiting'),
  running: translate('job.status.running'),
  done: translate('job.status.done'),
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
        <JobRow name={translate('job.listen')} status={run.listen} />
      </ol>
      <p className="small panel-text">{translate('panel.running.note')}</p>
    </>
  )
}

function AudioPlayer({ audio, stem }: { audio: AudioState; stem: string }) {
  if (audio.kind === 'ready') {
    return <Player key={audio.url} url={audio.url} levels={audio.levels} title={stem} />
  }

  return <p className="small panel-text result-player__error">{audio.detail}</p>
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
        <span className="small">
          {translate('panel.done.summary', { composer: composerName(composer) })}
        </span>
      </div>
      <div className="result-player">
        <AudioPlayer audio={audio} stem={stem} />
      </div>
      <div className="result-actions">
        {audio.kind === 'ready' ? (
          <Button
            label={translate('panel.done.wav')}
            variant="inverse"
            size="lg"
            href={audio.url}
            download={`${stem}.wav`}
          />
        ) : null}
        <div className="result-links">
          <MoreLink label={translate('panel.done.midi')} href={midiUrl} download={`${stem}.mid`} />
          <MoreLink label={translate('panel.done.anotherScore')} onClick={onAnotherScore} />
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
      return <DangerNotice status={translate('panel.failed.status')} title={view.detail} body="" />
    case 'unreachable':
      return <p className="small panel-text">{UNREACHABLE_DETAIL}</p>
  }
}

function PanelAction({ view, canPerform, onPerform }: Omit<PanelProps, 'onAnotherScore'>) {
  if (view.kind === 'running') {
    return null
  }

  if (view.kind === 'unreachable') {
    return (
      <PanelButton label={translate('panel.action.reload')} onClick={() => location.reload()} />
    )
  }

  return (
    <PanelButton
      label={translate('panel.action.perform')}
      disabled={!canPerform}
      onClick={onPerform}
    />
  )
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
          {PANEL_LEADS[view.kind]}
        </p>
        <PanelBody view={view} onAnotherScore={onAnotherScore} />
      </div>
      <PanelAction view={view} canPerform={canPerform} onPerform={onPerform} />
    </aside>
  )
}
