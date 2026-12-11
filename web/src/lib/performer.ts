import * as audio from './audio.ts'
import {
  LISTEN_RUN_URL,
  buildListenBody,
  buildPerformBody,
  decodeMidi,
  interpretMessage,
  jobsWith,
  logFailedResponse,
  performRunUrl,
  readErrorDetail,
  socketUrl,
  type JobStatus,
  type Jobs,
  type PerformRequest,
  type ServerMessage,
} from './protocol.ts'
import { scoreStem } from './score.ts'

export const FAILURE_DETAILS = {
  missingMidi: '연주는 끝났지만 MIDI를 받지 못했어요. 서버 로그를 확인한 뒤 다시 연주를 만드세요.',
  disconnected: '연주 서버와 연결이 끊겼어요. 서버가 켜져 있는지 확인한 뒤 다시 연주를 만드세요.',
  unreachable:
    '연주 서버에 연결하지 못했어요. 프로젝트 폴더에서 model-compose up으로 서버를 띄운 뒤 다시 연주를 만드세요.',
} as const

export const UNREACHABLE_DETAIL =
  '프로젝트 폴더에서 model-compose up으로 서버를 띄운 뒤 이 페이지를 새로고침하세요.'

export const AUDIO_FAILURE_DETAILS = {
  unreachable:
    '연주 서버에 연결하지 못해 피아노 소리로 바꾸지 못했어요. 서버가 켜져 있는지 확인한 뒤 연주를 다시 만드세요. MIDI 파일은 아래에서 받을 수 있어요.',
  serverFailed:
    '피아노 소리로 바꾸지 못했어요. 서버 로그를 확인하세요. MIDI 파일은 아래에서 받을 수 있어요.',
  undecodable:
    '피아노 소리로 바꾼 WAV를 브라우저에서 읽지 못했어요. 다른 브라우저에서 연주를 다시 만드세요. MIDI 파일은 아래에서 받을 수 있어요.',
} as const

export interface Run {
  score: File
  composer: string
  jobs: Jobs
  listen: JobStatus
}

export type AudioState =
  { kind: 'ready'; url: string; levels: number[] } | { kind: 'failed'; detail: string }

export type PanelView =
  | { kind: 'idle' }
  | { kind: 'running'; run: Run }
  | { kind: 'done'; stem: string; composer: string; midiUrl: string; audio: AudioState }
  | { kind: 'failed'; detail: string }
  | { kind: 'unreachable' }

export interface PerformerOptions {
  sessionId: string
  onView: (view: PanelView) => void
  readLoudness?: (wav: Blob) => Promise<number[]>
}

export interface Performer {
  perform: (request: PerformRequest) => Promise<void>
  showIdle: () => void
  showUnreachable: () => void
}

export const IDLE_VIEW: PanelView = { kind: 'idle' }

function replaceObjectUrl(previous: string | null, blob: Blob): string {
  if (previous) {
    URL.revokeObjectURL(previous)
  }

  return URL.createObjectURL(blob)
}

export function createPerformer({
  sessionId,
  onView,
  readLoudness = audio.readLoudness,
}: PerformerOptions): Performer {
  let view: PanelView = IDLE_VIEW
  let run: Run | null = null
  let socket: WebSocket | null = null
  let midiUrl: string | null = null
  let audioUrl: string | null = null

  function show(next: PanelView) {
    view = next
    onView(next)
  }

  function showFailure(detail: string) {
    run = null
    show({ kind: 'failed', detail })
  }

  function showIdle() {
    show(IDLE_VIEW)
  }

  function showUnreachable() {
    run = null
    show({ kind: 'unreachable' })
  }

  function showDone(owner: PanelView, doneRun: Run, midi: Blob, audioState: AudioState) {
    if (view !== owner) {
      return
    }

    midiUrl = replaceObjectUrl(midiUrl, midi)
    show({
      kind: 'done',
      stem: scoreStem(doneRun.score),
      composer: doneRun.composer,
      midiUrl,
      audio: audioState,
    })
  }

  async function renderAudio(owner: PanelView, doneRun: Run, midi: Blob) {
    const showAudioFailure = (detail: string) =>
      showDone(owner, doneRun, midi, { kind: 'failed', detail })
    let wav: Blob

    try {
      const response = await fetch(LISTEN_RUN_URL, {
        method: 'POST',
        body: buildListenBody(midi, scoreStem(doneRun.score)),
      })

      if (!response.ok) {
        await logFailedResponse(response)
        showAudioFailure(AUDIO_FAILURE_DETAILS.serverFailed)
        return
      }

      wav = await response.blob()
    } catch (error) {
      console.error(error)
      showAudioFailure(AUDIO_FAILURE_DETAILS.unreachable)
      return
    }

    let levels: number[]

    try {
      levels = await readLoudness(wav)
    } catch (error) {
      console.error(error)
      showAudioFailure(AUDIO_FAILURE_DETAILS.undecodable)
      return
    }

    if (view !== owner) {
      return
    }

    audioUrl = replaceObjectUrl(audioUrl, wav)
    showDone(owner, doneRun, midi, { kind: 'ready', url: audioUrl, levels })
  }

  function listen(performedRun: Run, output: unknown) {
    if (typeof output !== 'string' || !output) {
      showFailure(FAILURE_DETAILS.missingMidi)
      return
    }

    const listening: Run = { ...performedRun, jobs: jobsWith('done'), listen: 'running' }

    show({ kind: 'running', run: listening })
    void renderAudio(view, listening, decodeMidi(output))
  }

  function handleMessage(message: ServerMessage) {
    if (!run) {
      return
    }

    const outcome = interpretMessage(run.jobs, run.composer, message)

    if (!outcome) {
      return
    }

    if (outcome.kind === 'jobs') {
      run = { ...run, jobs: outcome.jobs }
      show({ kind: 'running', run })
      return
    }

    if (outcome.kind === 'completed') {
      const performedRun = run
      run = null
      listen(performedRun, outcome.output)
      return
    }

    showFailure(outcome.detail)
  }

  function connectSocket(): Promise<void> {
    const opening = new WebSocket(socketUrl(location, sessionId))

    socket = opening
    opening.addEventListener('message', (event: MessageEvent<string>) =>
      handleMessage(JSON.parse(event.data) as ServerMessage),
    )
    opening.addEventListener('close', () => {
      if (run) {
        showFailure(FAILURE_DETAILS.disconnected)
      }

      socket = null
    })

    return new Promise((resolve, reject) => {
      opening.addEventListener('open', () => resolve(), { once: true })
      opening.addEventListener('error', () => reject(new Error('WebSocket connection failed')), {
        once: true,
      })
    })
  }

  async function perform(request: PerformRequest) {
    run = {
      score: request.score,
      composer: request.composer,
      jobs: jobsWith('waiting'),
      listen: 'waiting',
    }
    show({ kind: 'running', run })

    try {
      if (!socket) {
        await connectSocket()
      }

      const response = await fetch(performRunUrl(sessionId), {
        method: 'POST',
        body: buildPerformBody(request),
      })

      if (!response.ok) {
        showFailure(await readErrorDetail(response))
      }
    } catch (error) {
      console.error(error)
      showFailure(FAILURE_DETAILS.unreachable)
    }
  }

  return { perform, showIdle, showUnreachable }
}
