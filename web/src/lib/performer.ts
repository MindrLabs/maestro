import * as audio from './audio.ts'
import { translate } from './i18n.ts'
import {
  JOB_IDS,
  LISTEN_RUN_URL,
  buildListenBody,
  buildPerformBody,
  decodeMidi,
  interpretMessage,
  jobsWith,
  logFailedResponse,
  performRunUrl,
  readErrorDetail,
  readTaskId,
  socketUrl,
  type JobStatus,
  type Jobs,
  type PerformRequest,
  type ServerMessage,
} from './protocol.ts'
import { scoreStem } from './score.ts'
import {
  SETTINGS,
  STORED_VALUES,
  readStoredValue,
  removeSetting,
  removeStoredValue,
  writeStoredValue,
} from './storage.ts'

export const FAILURE_DETAILS = {
  missingMidi: translate('failure.missingMidi'),
  disconnected: translate('failure.disconnected'),
  unreachable: translate('failure.unreachable'),
} as const

export const UNREACHABLE_DETAIL = translate('unreachable.detail')

export const AUDIO_FAILURE_DETAILS = {
  unreachable: translate('audioFailure.unreachable'),
  serverFailed: translate('audioFailure.serverFailed'),
  undecodable: translate('audioFailure.undecodable'),
} as const

export interface Run {
  score: File
  composer: string
  jobs: Jobs
  listen: JobStatus
}

export type AudioState =
  { kind: 'ready'; url: string; levels: number[] } | { kind: 'failed'; detail: string }

type StoredAudio =
  { kind: 'ready'; wav: Blob; levels: number[] } | { kind: 'failed'; detail: string }

type StoredPerformance =
  | { phase: 'performing'; request: PerformRequest; jobs: Jobs; taskId: string | null }
  | { phase: 'listening'; run: Run; midi: Blob }
  | { phase: 'done'; run: Run; midi: Blob; audio: StoredAudio }
  | { phase: 'failed'; detail: string }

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
  restore: () => Promise<void>
  resume: () => Promise<void>
  showIdle: () => void
  showUnreachable: () => void
}

export const IDLE_VIEW: PanelView = { kind: 'idle' }

const JOB_STATUSES: readonly JobStatus[] = ['waiting', 'running', 'done']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isJobStatus(value: unknown): value is JobStatus {
  return (JOB_STATUSES as readonly unknown[]).includes(value)
}

function isJobs(value: unknown): value is Jobs {
  return isRecord(value) && JOB_IDS.every((job) => isJobStatus(value[job]))
}

function isPerformRequest(value: unknown): value is PerformRequest {
  return (
    isRecord(value) &&
    value.score instanceof File &&
    typeof value.composer === 'string' &&
    typeof value.boolPedal === 'boolean'
  )
}

function isRun(value: unknown): value is Run {
  return (
    isRecord(value) &&
    value.score instanceof File &&
    typeof value.composer === 'string' &&
    isJobs(value.jobs) &&
    isJobStatus(value.listen)
  )
}

function isStoredAudio(value: unknown): value is StoredAudio {
  if (!isRecord(value)) {
    return false
  }

  if (value.kind === 'failed') {
    return typeof value.detail === 'string'
  }

  return (
    value.kind === 'ready' &&
    value.wav instanceof Blob &&
    Array.isArray(value.levels) &&
    value.levels.every((level) => typeof level === 'number')
  )
}

function isStoredPerformance(value: unknown): value is StoredPerformance {
  if (!isRecord(value)) {
    return false
  }

  switch (value.phase) {
    case 'performing':
      return (
        isPerformRequest(value.request) &&
        isJobs(value.jobs) &&
        (value.taskId === null || typeof value.taskId === 'string')
      )
    case 'listening':
      return isRun(value.run) && value.midi instanceof Blob
    case 'done':
      return isRun(value.run) && value.midi instanceof Blob && isStoredAudio(value.audio)
    case 'failed':
      return typeof value.detail === 'string'
    default:
      return false
  }
}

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
  let activeRequest: PerformRequest | null = null
  let taskId: string | null = null
  let restored: Extract<StoredPerformance, { phase: 'performing' | 'listening' }> | null = null
  let leaving = false

  addEventListener('pagehide', () => {
    leaving = true
  })
  addEventListener('pageshow', () => {
    leaving = false
  })

  function store(performance: StoredPerformance | null) {
    if (leaving) {
      return
    }

    void (performance
      ? writeStoredValue(STORED_VALUES.performance, performance)
      : removeStoredValue(STORED_VALUES.performance))
  }

  function storePerforming() {
    if (run && activeRequest) {
      store({ phase: 'performing', request: activeRequest, jobs: run.jobs, taskId })
    }
  }

  function show(next: PanelView) {
    view = next
    onView(next)
  }

  function showFailure(detail: string) {
    run = null
    activeRequest = null
    store({ phase: 'failed', detail })
    show({ kind: 'failed', detail })
  }

  function showIdle() {
    store(null)
    show(IDLE_VIEW)
  }

  function showUnreachable() {
    if (view !== IDLE_VIEW) {
      return
    }

    run = null
    show({ kind: 'unreachable' })
  }

  function audioStateFor(stored: StoredAudio): AudioState {
    if (stored.kind === 'failed') {
      return stored
    }

    audioUrl = replaceObjectUrl(audioUrl, stored.wav)
    return { kind: 'ready', url: audioUrl, levels: stored.levels }
  }

  function showDone(owner: PanelView, doneRun: Run, midi: Blob, stored: StoredAudio) {
    if (view !== owner) {
      return
    }

    store({ phase: 'done', run: doneRun, midi, audio: stored })

    const audioState = audioStateFor(stored)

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

    showDone(owner, doneRun, midi, { kind: 'ready', wav, levels })
  }

  function startListening(performedRun: Run, midi: Blob) {
    const listening: Run = { ...performedRun, jobs: jobsWith('done'), listen: 'running' }

    activeRequest = null
    store({ phase: 'listening', run: listening, midi })
    show({ kind: 'running', run: listening })
    void renderAudio(view, listening, midi)
  }

  function listen(performedRun: Run, output: unknown) {
    if (typeof output !== 'string' || !output) {
      showFailure(FAILURE_DETAILS.missingMidi)
      return
    }

    startListening(performedRun, decodeMidi(output))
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
      storePerforming()
      show({ kind: 'running', run })
      return
    }

    if (outcome.kind === 'completed') {
      const performedRun = run
      run = null
      listen(performedRun, outcome.output)
      return
    }

    if (outcome.kind === 'lost') {
      if (activeRequest) {
        void perform(activeRequest)
      }

      return
    }

    showFailure(outcome.detail)
  }

  function connectSocket(resumedTaskId?: string): Promise<void> {
    const opening = new WebSocket(socketUrl(location, sessionId, resumedTaskId))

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
    activeRequest = request
    taskId = null
    run = {
      score: request.score,
      composer: request.composer,
      jobs: jobsWith('waiting'),
      listen: 'waiting',
    }
    removeSetting(SETTINGS.playerPosition)
    storePerforming()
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
        return
      }

      const startedTaskId = await readTaskId(response)

      if (activeRequest === request) {
        taskId = startedTaskId
        storePerforming()
      }
    } catch (error) {
      console.error(error)
      showFailure(FAILURE_DETAILS.unreachable)
    }
  }

  async function resumeTask(stored: Extract<StoredPerformance, { phase: 'performing' }>) {
    if (!stored.taskId) {
      await perform(stored.request)
      return
    }

    activeRequest = stored.request
    taskId = stored.taskId
    run = {
      score: stored.request.score,
      composer: stored.request.composer,
      jobs: stored.jobs,
      listen: 'waiting',
    }
    show({ kind: 'running', run })

    try {
      await connectSocket(stored.taskId)
    } catch (error) {
      console.error(error)
      showFailure(FAILURE_DETAILS.unreachable)
    }
  }

  async function restore() {
    try {
      const stored = await readStoredValue(STORED_VALUES.performance)

      if (stored === undefined || view !== IDLE_VIEW) {
        return
      }

      if (!isStoredPerformance(stored)) {
        console.warn('Stored performance is invalid', stored)
        await removeStoredValue(STORED_VALUES.performance)
        return
      }

      switch (stored.phase) {
        case 'performing':
        case 'listening':
          restored = stored
          return
        case 'done':
          showDone(view, stored.run, stored.midi, stored.audio)
          return
        case 'failed':
          showFailure(stored.detail)
      }
    } catch (error) {
      console.error(error)
      await removeStoredValue(STORED_VALUES.performance)
    }
  }

  async function resume() {
    const stored = restored

    restored = null

    if (!stored || view !== IDLE_VIEW) {
      return
    }

    if (stored.phase === 'performing') {
      await resumeTask(stored)
      return
    }

    startListening(stored.run, stored.midi)
  }

  return { perform, restore, resume, showIdle, showUnreachable }
}
