const WAVE_BARS = 64

export function formatTime(seconds: number): string {
  const whole = Math.floor(Number.isFinite(seconds) ? seconds : 0)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

export function loudnessLevels(samples: Float32Array, barCount: number = WAVE_BARS): number[] {
  const size = Math.max(1, Math.floor(samples.length / barCount))
  const levels = Array.from({ length: barCount }, (_, bar) => {
    let sum = 0

    for (let index = bar * size; index < Math.min(samples.length, (bar + 1) * size); index += 1) {
      sum += samples[index] ** 2
    }

    return Math.sqrt(sum / size)
  })

  const loudest = Math.max(...levels) || 1
  return levels.map((level) => level / loudest)
}

export async function readLoudness(blob: Blob): Promise<number[]> {
  const context = new AudioContext()

  try {
    const buffer = await context.decodeAudioData(await blob.arrayBuffer())
    return loudnessLevels(buffer.getChannelData(0))
  } finally {
    void context.close()
  }
}
