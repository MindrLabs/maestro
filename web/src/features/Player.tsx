import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'

import { classes } from '../components/classes.ts'
import { formatTime } from '../lib/audio.ts'
import { translate } from '../lib/i18n.ts'
import { SETTINGS, readSetting, writeSetting } from '../lib/storage.ts'

const SEEK_SECONDS = 5
const PLAY_ICON = 'M7 4.5v15l12-7.5z'
const PAUSE_ICON = 'M6 4.5h4v15H6zM14 4.5h4v15h-4z'
const PLAYING_EVENTS = ['play', 'pause', 'ended']
const PROGRESS_EVENTS = ['timeupdate', 'loadedmetadata', 'seeked']
const POSITION_EVENTS = ['timeupdate', 'seeked', 'pause']

interface Playback {
  paused: boolean
  currentTime: number
  duration: number
}

const STOPPED: Playback = { paused: true, currentTime: 0, duration: 0 }

interface PlayerProps {
  url: string
  levels: number[]
  title: string
}

export function Player({ url, levels, title }: PlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [playback, setPlayback] = useState<Playback>(STOPPED)

  useEffect(() => {
    const audio = new Audio(url)
    const update = () =>
      setPlayback({
        paused: audio.paused,
        currentTime: audio.currentTime,
        duration: Number.isFinite(audio.duration) ? audio.duration : 0,
      })
    const events = [...PLAYING_EVENTS, ...PROGRESS_EVENTS]
    const savePosition = () => writeSetting(SETTINGS.playerPosition, audio.currentTime)
    const restorePosition = () => {
      const position = readSetting(SETTINGS.playerPosition)

      if (typeof position === 'number' && position < audio.duration) {
        audio.currentTime = position
      }

      POSITION_EVENTS.forEach((name) => audio.addEventListener(name, savePosition))
    }

    audioRef.current = audio
    events.forEach((name) => audio.addEventListener(name, update))
    audio.addEventListener('loadedmetadata', restorePosition, { once: true })

    return () => {
      events.forEach((name) => audio.removeEventListener(name, update))
      audio.removeEventListener('loadedmetadata', restorePosition)
      POSITION_EVENTS.forEach((name) => audio.removeEventListener(name, savePosition))
      audio.pause()
      audioRef.current = null
    }
  }, [url])

  function seek(seconds: number) {
    const audio = audioRef.current

    if (audio && Number.isFinite(audio.duration)) {
      audio.currentTime = Math.min(Math.max(seconds, 0), audio.duration)
    }
  }

  function toggle() {
    const audio = audioRef.current

    if (!audio) {
      return
    }

    if (audio.paused) {
      void audio.play()
    } else {
      audio.pause()
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    const audio = audioRef.current

    if (!audio) {
      return
    }

    const box = event.currentTarget.getBoundingClientRect()

    seek(((event.clientX - box.left) / box.width) * audio.duration)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const audio = audioRef.current

    if (!audio) {
      return
    }

    const targets: Record<string, number> = {
      ArrowRight: audio.currentTime + SEEK_SECONDS,
      ArrowUp: audio.currentTime + SEEK_SECONDS,
      ArrowLeft: audio.currentTime - SEEK_SECONDS,
      ArrowDown: audio.currentTime - SEEK_SECONDS,
      Home: 0,
      End: audio.duration,
    }

    if (event.key in targets) {
      event.preventDefault()
      seek(targets[event.key])
    }
  }

  const { paused, currentTime, duration } = playback
  const played = duration ? Math.round((currentTime / duration) * levels.length) : 0

  return (
    <>
      <div
        className="wave"
        tabIndex={0}
        role="slider"
        aria-label={translate('player.position', { title })}
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(currentTime)}
        aria-valuetext={formatTime(currentTime)}
        onPointerDown={handlePointerDown}
        onKeyDown={handleKeyDown}
      >
        {levels.map((level, position) => (
          <span
            key={position}
            className={classes('wave__bar', position < played && 'wave__bar--played')}
            style={{ height: `${Math.max(4, Math.round(level * 100))}%` }}
          />
        ))}
      </div>
      <div className="wave-meta">
        <button className="label wave-play" type="button" onClick={toggle}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={paused ? PLAY_ICON : PAUSE_ICON} />
          </svg>
          <span>{paused ? translate('player.play') : translate('player.pause')}</span>
        </button>
        <span className="small wave-time">
          {`${formatTime(currentTime)} / ${formatTime(duration)}`}
        </span>
      </div>
    </>
  )
}
