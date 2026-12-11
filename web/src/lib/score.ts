import { translate } from './i18n.ts'

const SCORE_EXTENSIONS = ['.musicxml', '.mxl', '.xml']

export const SCORE_MESSAGES = {
  placeholder: translate('score.placeholder'),
  notScore: translate('score.notScore'),
  missing: translate('score.missing'),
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
