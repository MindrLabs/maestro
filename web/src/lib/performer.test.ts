import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  AUDIO_FAILURE_DETAILS,
  FAILURE_DETAILS,
  createPerformer,
  type PanelView,
} from './performer.ts'
import { RESPONSE_DETAILS } from './protocol.ts'

class FakeWebSocket extends EventTarget {
  static instances: FakeWebSocket[] = []

  url: string

  constructor(url: string) {
    super()
    this.url = url
    FakeWebSocket.instances.push(this)
  }

  open() {
    this.dispatchEvent(new Event('open'))
  }

  receive(message: unknown) {
    this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(message) }))
  }

  close() {
    this.dispatchEvent(new Event('close'))
  }

  fail() {
    this.dispatchEvent(new Event('error'))
    this.close()
  }
}

const score = new File(['<score/>'], 'etude.musicxml')
const request = { score, composer: 'Chopin', boolPedal: true }

function setup(readLoudness = vi.fn(async () => [0.5, 1])) {
  const views: PanelView[] = []
  const performer = createPerformer({
    sessionId: 'session',
    onView: (view) => views.push(view),
    readLoudness,
  })

  return { performer, views, latest: () => views[views.length - 1] }
}

async function startRun(performer: ReturnType<typeof setup>['performer']) {
  const performing = performer.perform(request)
  const socket = FakeWebSocket.instances[FakeWebSocket.instances.length - 1]

  socket.open()
  await performing

  return socket
}

let fetchMock: ReturnType<typeof vi.fn>
let objectUrlCount = 0

beforeEach(() => {
  FakeWebSocket.instances = []
  objectUrlCount = 0
  fetchMock = vi.fn(async () => new Response('{}'))
  vi.stubGlobal('WebSocket', FakeWebSocket)
  vi.stubGlobal('fetch', fetchMock)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  URL.createObjectURL = vi.fn(() => {
    objectUrlCount += 1
    return `blob:${objectUrlCount}`
  })

  URL.revokeObjectURL = vi.fn()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('createPerformer', () => {
  it('opens the session socket and posts the perform run', async () => {
    const { performer, latest } = setup()
    const socket = await startRun(performer)

    expect(socket.url).toBe(`ws://${location.host}/api/ws?session=session`)
    expect(fetchMock).toHaveBeenCalledOnce()

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    const body = init.body as FormData

    expect(url).toBe('/api/workflows/runs?session_id=session')
    expect(init.method).toBe('POST')
    expect(body.get('input[composer]')).toBe('Chopin')
    expect(body.get('input[bool_pedal]')).toBe('true')
    expect(latest()).toEqual({
      kind: 'running',
      run: {
        score,
        composer: 'Chopin',
        jobs: { 'keep-piano-parts': 'waiting', perform: 'waiting' },
        listen: 'waiting',
      },
    })
  })

  it('reuses the open socket for the next run', async () => {
    const { performer } = setup()

    await startRun(performer)
    await performer.perform(request)

    expect(FakeWebSocket.instances).toHaveLength(1)
  })

  it('follows job events while running', async () => {
    const { performer, latest } = setup()
    const socket = await startRun(performer)

    socket.receive({ type: 'job_event', data: { job_id: 'keep-piano-parts', event: 'started' } })

    expect(latest()).toMatchObject({
      kind: 'running',
      run: { jobs: { 'keep-piano-parts': 'running', perform: 'waiting' } },
    })
  })

  it('keeps running while the listen workflow renders the MIDI, then shows it done', async () => {
    const readLoudness = vi.fn(async () => [0.5, 1])
    const { performer, latest } = setup(readLoudness)
    const socket = await startRun(performer)

    fetchMock.mockResolvedValueOnce(new Response('RIFF'))
    socket.receive({ type: 'task_state', data: { status: 'completed', output: btoa('MThd') } })

    expect(latest()).toEqual({
      kind: 'running',
      run: {
        score,
        composer: 'Chopin',
        jobs: { 'keep-piano-parts': 'done', perform: 'done' },
        listen: 'running',
      },
    })

    await vi.waitFor(() => expect(latest()).toMatchObject({ kind: 'done' }))

    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit]

    expect(url).toBe('/api/workflows/runs')
    expect((init.body as FormData).get('workflow_id')).toBe('listen')
    expect(latest()).toEqual({
      kind: 'done',
      stem: 'etude',
      composer: 'Chopin',
      midiUrl: 'blob:2',
      audio: { kind: 'ready', url: 'blob:1', levels: [0.5, 1] },
    })
  })

  it('ignores messages once the run is done', async () => {
    const { performer, views } = setup()
    const socket = await startRun(performer)

    socket.receive({ type: 'task_state', data: { status: 'failed', error: 'boom' } })
    const count = views.length
    socket.receive({ type: 'task_state', data: { status: 'completed', output: btoa('MThd') } })

    expect(views).toHaveLength(count)
    expect(views[count - 1]).toMatchObject({ kind: 'failed' })
  })

  it('fails when the run completes without MIDI', async () => {
    const { performer, latest } = setup()
    const socket = await startRun(performer)

    socket.receive({ type: 'task_event', data: { status: 'completed', output: '' } })

    expect(latest()).toEqual({ kind: 'failed', detail: FAILURE_DETAILS.missingMidi })
  })

  it('shows the server failure message in the player when the listen run fails', async () => {
    const { performer, latest } = setup()
    const socket = await startRun(performer)

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }))
    socket.receive({ type: 'task_state', data: { status: 'completed', output: btoa('MThd') } })

    await vi.waitFor(() =>
      expect(latest()).toMatchObject({
        audio: {
          kind: 'failed',
          detail: AUDIO_FAILURE_DETAILS.serverFailed,
        },
      }),
    )
  })

  it('shows a connection message when the listen request throws', async () => {
    const { performer, latest } = setup()
    const socket = await startRun(performer)

    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    socket.receive({ type: 'task_state', data: { status: 'completed', output: btoa('MThd') } })

    await vi.waitFor(() =>
      expect(latest()).toMatchObject({
        audio: { kind: 'failed', detail: AUDIO_FAILURE_DETAILS.unreachable },
      }),
    )
  })

  it('drops the rendered audio when the panel moved on', async () => {
    const { performer, latest } = setup()
    const socket = await startRun(performer)

    fetchMock.mockResolvedValueOnce(new Response('RIFF'))
    socket.receive({ type: 'task_state', data: { status: 'completed', output: btoa('MThd') } })
    performer.showIdle()

    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(latest()).toEqual({ kind: 'idle' })
  })

  it('fails with the rejected message when the run is rejected', async () => {
    const { performer, latest } = setup()

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 422 }))
    await startRun(performer)

    expect(latest()).toEqual({ kind: 'failed', detail: RESPONSE_DETAILS.rejected })
  })

  it('fails with the unreachable message when the socket cannot open', async () => {
    const { performer, latest } = setup()
    const performing = performer.perform(request)

    FakeWebSocket.instances[0].fail()
    await performing

    expect(latest()).toEqual({ kind: 'failed', detail: FAILURE_DETAILS.unreachable })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('fails when the socket closes during a run and reconnects next time', async () => {
    const { performer, latest } = setup()
    const socket = await startRun(performer)

    socket.close()

    expect(latest()).toEqual({ kind: 'failed', detail: FAILURE_DETAILS.disconnected })

    const performing = performer.perform(request)

    expect(FakeWebSocket.instances).toHaveLength(2)
    FakeWebSocket.instances[1].open()
    await performing
  })
})
