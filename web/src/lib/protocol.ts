export const PERFORM_WORKFLOW_ID = 'perform'
export const LISTEN_WORKFLOW_ID = 'listen'
export const JOB_IDS = ['keep-piano-parts', 'perform'] as const

export type JobId = (typeof JOB_IDS)[number]
export type JobStatus = 'waiting' | 'running' | 'done'
export type Jobs = Record<JobId, JobStatus>

export interface ServerMessage {
  type?: string
  data?: Record<string, unknown>
}

export interface PerformRequest {
  score: File
  composer: string
  boolPedal: boolean
  disklavier: boolean
}

export interface SchemaVariable {
  name?: string
  subtype?: string
  default?: string
}

export type MessageOutcome =
  | { kind: 'jobs'; jobs: Jobs }
  | { kind: 'completed'; output: unknown }
  | { kind: 'failed'; detail: string }

export function jobName(job: JobId, composer: string): string {
  return job === 'perform' ? `${composer} 스타일로 연주하기` : '피아노 파트 남기기'
}

export const JOB_FAILURE_DETAILS: Record<JobId, string> = {
  'keep-piano-parts':
    '악보에서 피아노 파트를 고르지 못했어요. 파일이 깨지지 않았는지, 파트별(partwise)로 저장한 MusicXML인지, 음높이가 있는 파트가 들었는지 확인한 뒤 다시 연주를 만드세요.',
  perform: '고른 스타일로 연주하다가 오류가 났어요. 서버 로그를 확인한 뒤 다시 연주를 만드세요.',
}

export const TASK_FAILURE_DETAIL =
  '연주를 만들다가 오류가 났어요. 서버 로그를 확인한 뒤 다시 연주를 만드세요.'
export const TASK_CANCELLATION_DETAIL = '작업이 중간에 멈췄어요. 다시 연주를 만드세요.'

const JOB_STATUSES = new Map<unknown, JobStatus>([
  ['started', 'running'],
  ['completed', 'done'],
])

export function waitingJobs(): Jobs {
  return Object.fromEntries(JOB_IDS.map((job) => [job, 'waiting'])) as Jobs
}

function isJobId(value: unknown): value is JobId {
  return (JOB_IDS as readonly unknown[]).includes(value)
}

function failureDetail(jobs: Jobs, composer: string, status: unknown): string {
  const job = JOB_IDS.find((id) => jobs[id] === 'running')

  if (status === 'cancelled') {
    return job
      ? `${jobName(job, composer)} 단계가 중간에 멈췄어요. 다시 연주를 만드세요.`
      : TASK_CANCELLATION_DETAIL
  }

  return job ? JOB_FAILURE_DETAILS[job] : TASK_FAILURE_DETAIL
}

export function interpretMessage(
  jobs: Jobs,
  composer: string,
  message: ServerMessage,
): MessageOutcome | null {
  const data = message.data || {}

  if (message.type === 'job_event' && isJobId(data.job_id)) {
    const status = JOB_STATUSES.get(data.event)
    return status ? { kind: 'jobs', jobs: { ...jobs, [data.job_id]: status } } : null
  }

  if (message.type !== 'task_event' && message.type !== 'task_state') {
    return null
  }

  if (data.status === 'completed') {
    return { kind: 'completed', output: data.output }
  }

  if (data.status === 'failed' || data.status === 'cancelled') {
    if (data.error) {
      console.error('Task failed', data.error)
    }

    return { kind: 'failed', detail: failureDetail(jobs, composer, data.status) }
  }

  return null
}

export function socketUrl(location: Location, sessionId: string): string {
  const protocol = location.protocol === 'https:' ? 'wss' : 'ws'
  return `${protocol}://${location.host}/api/ws?session=${sessionId}`
}

export function performRunUrl(sessionId: string): string {
  return `/api/workflows/runs?session_id=${sessionId}`
}

export const LISTEN_RUN_URL = '/api/workflows/runs'
export const SCHEMA_URL = `/api/workflows/${PERFORM_WORKFLOW_ID}/schema`

export function buildPerformBody(request: PerformRequest): FormData {
  const body = new FormData()

  body.append('workflow_id', PERFORM_WORKFLOW_ID)
  body.append('wait_for_completion', 'false')
  body.append('subscribe_task', 'true')
  body.append('input[score]', request.score)
  body.append('input[composer]', request.composer)
  body.append('input[bool_pedal]', String(request.boolPedal))
  body.append('input[disklavier]', String(request.disklavier))

  return body
}

export function buildListenBody(midi: Blob, stem: string): FormData {
  const body = new FormData()

  body.append('workflow_id', LISTEN_WORKFLOW_ID)
  body.append('output_only', 'true')
  body.append('input[midi]', midi, `${stem}.mid`)

  return body
}

export const RESPONSE_DETAILS = {
  rejected: '서버가 요청을 받아들이지 않았어요. 고른 악보와 옵션을 확인한 뒤 다시 연주를 만드세요.',
  serverFailed: '연주 서버에서 오류가 났어요. 서버 로그를 확인한 뒤 다시 연주를 만드세요.',
} as const

export async function logFailedResponse(response: Response) {
  const body = await response.text().catch(() => '')
  console.error(`Request failed with status ${response.status}`, body)
}

export async function readErrorDetail(response: Response): Promise<string> {
  await logFailedResponse(response)

  return response.status < 500 ? RESPONSE_DETAILS.rejected : RESPONSE_DETAILS.serverFailed
}

export function decodeMidi(output: string): Blob {
  return new Blob([Uint8Array.from(atob(output), (character) => character.charCodeAt(0))], {
    type: 'audio/midi',
  })
}

export function composerChoices(variable: SchemaVariable | undefined): {
  names: string[]
  selected: string
} {
  if (!variable) {
    throw new Error('The perform workflow schema has no composer input.')
  }

  const names = (variable.subtype || '').split(',').filter(Boolean)
  return { names, selected: variable.default || names[0] }
}

export async function loadComposerChoices() {
  const response = await fetch(SCHEMA_URL)

  if (!response.ok) {
    throw new Error(`Schema request failed with status ${response.status}`)
  }

  const schema = (await response.json()) as { input: SchemaVariable[] }
  return composerChoices(schema.input.find((variable) => variable.name === 'composer'))
}
