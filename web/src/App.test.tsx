import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { App } from './App.tsx'
import { UNREACHABLE_DETAIL } from './lib/performer.ts'
import { SCORE_MESSAGES } from './lib/score.ts'

const SCHEMA = {
  input: [
    { name: 'score', type: 'file' },
    { name: 'composer', type: 'select', subtype: 'Bach,Chopin,Liszt', default: 'Chopin' },
  ],
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(SCHEMA))),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('App', () => {
  it('lists the composers from the schema and checks the default', async () => {
    render(<App sessionId="session" />)

    const chopin = await screen.findByRole('radio', { name: 'Chopin' })

    expect(chopin).toHaveAttribute('aria-checked', 'true')
    expect(chopin).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('radio', { name: 'Bach' })).toHaveAttribute('tabindex', '-1')
  })

  it('moves the composer choice and focus with the arrow keys, wrapping around', async () => {
    render(<App sessionId="session" />)

    fireEvent.keyDown(await screen.findByRole('radio', { name: 'Chopin' }), { key: 'ArrowRight' })
    const liszt = screen.getByRole('radio', { name: 'Liszt' })

    expect(liszt).toHaveAttribute('aria-checked', 'true')
    expect(liszt).toHaveFocus()

    fireEvent.keyDown(liszt, { key: 'ArrowDown' })

    expect(screen.getByRole('radio', { name: 'Bach' })).toHaveFocus()
  })

  it('asks for a score before performing', async () => {
    render(<App sessionId="session" />)
    await screen.findByRole('radio', { name: 'Chopin' })

    fireEvent.click(screen.getByRole('button', { name: /연주 만들기/ }))

    expect(screen.getByText(SCORE_MESSAGES.missing)).toBeInTheDocument()
    expect(screen.getByLabelText('악보')).toHaveFocus()
  })

  it('rejects a file that is not MusicXML', () => {
    render(<App sessionId="session" />)

    fireEvent.change(screen.getByLabelText('악보'), {
      target: { files: [new File(['x'], 'song.mp3')] },
    })

    expect(screen.getByText('song.mp3')).toBeInTheDocument()
    expect(screen.getByText(SCORE_MESSAGES.notScore)).toBeInTheDocument()
    expect(screen.getByLabelText('악보')).toHaveAttribute('aria-invalid', 'true')
  })

  it('shows the unreachable panel when the schema cannot be loaded', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 502 })),
    )
    render(<App sessionId="session" />)

    expect(await screen.findByText(UNREACHABLE_DETAIL)).toBeInTheDocument()
    expect(screen.getByText('연주 서버에 연결하지 못했어요.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '페이지 새로고침' })).toBeInTheDocument()
  })
})
