const SCORE_EXTENSIONS = ['.musicxml', '.mxl', '.xml']

export const SCORE_MESSAGES = {
  placeholder: '악보를 끌어다 놓거나 눌러서 고르세요',
  notScore: 'MusicXML 악보가 아니에요. .musicxml, .mxl, .xml 파일을 골라 주세요.',
  missing: '연주할 MusicXML 악보를 먼저 골라 주세요.',
} as const

export const SCORE_ACCEPT = SCORE_EXTENSIONS.join(',')

export function isScoreFile(file: File): boolean {
  const name = file.name.toLowerCase()
  return SCORE_EXTENSIONS.some((extension) => name.endsWith(extension))
}

export function scoreMessageFor(file: File | null): string {
  return file && !isScoreFile(file) ? SCORE_MESSAGES.notScore : ''
}

export function scoreStem(score: File): string {
  return score.name.replace(/\.[^.]+$/, '')
}
