import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  JOB_FAILURE_DETAILS,
  RESPONSE_DETAILS,
  TASK_CANCELLATION_DETAIL,
  TASK_FAILURE_DETAIL,
  type Jobs,
  buildListenBody,
  buildPerformBody,
  composerChoices,
  interpretMessage,
  jobName,
  jobsWith,
  readErrorDetail,
  socketUrl,
} from './protocol.ts'

describe('interpretMessage', () => {
  it('marks a started job as running and a completed job as done', () => {
    const started = interpretMessage(jobsWith('waiting'), 'Chopin', {
      type: 'job_event',
      data: { job_id: 'keep-piano-parts', event: 'started' },
    })
    const finished = interpretMessage(jobsWith('waiting'), 'Chopin', {
      type: 'job_event',
      data: { job_id: 'perform', event: 'completed' },
    })

    expect(started).toEqual({
      kind: 'jobs',
      jobs: { 'keep-piano-parts': 'running', perform: 'waiting' },
    })
    expect(finished).toEqual({
      kind: 'jobs',
      jobs: { 'keep-piano-parts': 'waiting', perform: 'done' },
    })
  })

  it('ignores job events for unknown jobs and unrelated message types', () => {
    expect(
      interpretMessage(jobsWith('waiting'), 'Chopin', {
        type: 'job_event',
        data: { job_id: 'other' },
      }),
    ).toBeNull()
    expect(interpretMessage(jobsWith('waiting'), 'Chopin', { type: 'pong' })).toBeNull()
    expect(
      interpretMessage(jobsWith('waiting'), 'Chopin', {
        type: 'task_state',
        data: { status: 'processing' },
      }),
    ).toBeNull()
  })

  it('reports completion with the raw output from task events and task states', () => {
    for (const type of ['task_event', 'task_state']) {
      expect(
        interpretMessage(jobsWith('waiting'), 'Chopin', {
          type,
          data: { status: 'completed', output: 'TVRoZA==' },
        }),
      ).toEqual({ kind: 'completed', output: 'TVRoZA==' })
    }
  })

  it('keeps the failed job running so the task failure that follows names it', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const running: Jobs = { 'keep-piano-parts': 'running', perform: 'waiting' }

    expect(
      interpretMessage(running, 'Chopin', {
        type: 'job_event',
        data: { job_id: 'keep-piano-parts', event: 'failed' },
      }),
    ).toBeNull()
    expect(
      interpretMessage(running, 'Chopin', {
        type: 'task_state',
        data: { status: 'failed', error: 'boom' },
      }),
    ).toEqual({ kind: 'failed', detail: JOB_FAILURE_DETAILS['keep-piano-parts'] })
    expect(console.error).toHaveBeenCalledWith('Task failed', 'boom')
  })

  it('names the cancelled job the same way the job list does', () => {
    const running: Jobs = { 'keep-piano-parts': 'done', perform: 'running' }

    expect(
      interpretMessage(running, 'Chopin', { type: 'task_event', data: { status: 'cancelled' } }),
    ).toEqual({
      kind: 'failed',
      detail: `${jobName('perform', 'Chopin')} 단계가 중간에 멈췄어요. 다시 연주를 만드세요.`,
    })
  })

  it('falls back to task messages when no job is running', () => {
    expect(
      interpretMessage(jobsWith('waiting'), 'Chopin', {
        type: 'task_state',
        data: { status: 'failed' },
      }),
    ).toEqual({ kind: 'failed', detail: TASK_FAILURE_DETAIL })
    expect(
      interpretMessage(jobsWith('waiting'), 'Chopin', {
        type: 'task_event',
        data: { status: 'cancelled' },
      }),
    ).toEqual({ kind: 'failed', detail: TASK_CANCELLATION_DETAIL })
  })
})

describe('request bodies', () => {
  it('sends the perform workflow fields the server expects', () => {
    const score = new File(['<score/>'], 'etude.musicxml')
    const body = buildPerformBody({ score, composer: 'Liszt', boolPedal: true })

    expect(body.get('workflow_id')).toBe('perform')
    expect(body.get('wait_for_completion')).toBe('false')
    expect(body.get('subscribe_task')).toBe('true')
    expect((body.get('input[score]') as File).name).toBe('etude.musicxml')
    expect(body.get('input[composer]')).toBe('Liszt')
    expect(body.get('input[bool_pedal]')).toBe('true')
  })

  it('sends the listen workflow fields with the MIDI named after the score', () => {
    const body = buildListenBody(new Blob(['midi']), 'etude')

    expect(body.get('workflow_id')).toBe('listen')
    expect(body.get('output_only')).toBe('true')
    expect((body.get('input[midi]') as File).name).toBe('etude.mid')
  })
})

describe('socketUrl', () => {
  it('uses ws for http pages and carries the session', () => {
    expect(socketUrl({ protocol: 'http:', host: 'h:5173' } as Location, 'abc')).toBe(
      'ws://h:5173/api/ws?session=abc',
    )
  })

  it('uses wss for https pages', () => {
    expect(socketUrl({ protocol: 'https:', host: 'h' } as Location, 'abc')).toBe(
      'wss://h/api/ws?session=abc',
    )
  })
})

describe('readErrorDetail', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('explains a rejected request and logs the raw body', async () => {
    const response = new Response(JSON.stringify({ detail: 'bad score' }), { status: 422 })

    expect(await readErrorDetail(response)).toBe(RESPONSE_DETAILS.rejected)
    expect(console.error).toHaveBeenCalledWith(
      'Request failed with status 422',
      '{"detail":"bad score"}',
    )
  })

  it('explains a server failure', async () => {
    expect(await readErrorDetail(new Response('oops', { status: 502 }))).toBe(
      RESPONSE_DETAILS.serverFailed,
    )
  })
})

describe('composerChoices', () => {
  it('splits the select subtype and prefers the declared default', () => {
    expect(
      composerChoices({ name: 'composer', subtype: 'Bach,Chopin', default: 'Chopin' }),
    ).toEqual({ names: ['Bach', 'Chopin'], selected: 'Chopin' })
  })

  it('falls back to the first composer without a default', () => {
    expect(composerChoices({ name: 'composer', subtype: 'Bach,Chopin' }).selected).toBe('Bach')
  })

  it('rejects a schema without a composer input', () => {
    expect(() => composerChoices(undefined)).toThrow('no composer input')
  })
})
