// Formatação de texto da cifra e controle de velocidade, sem dependências externas.
export type TextSegment = { text: string; color?: string; bold?: boolean; italic?: boolean }
export type TextColors = { tab?: string; secondVoice?: string; section?: string }

const MARKUP = /\[([^\]]*)\]|\{([^}]*)\}|\(([^)]*)\)|<([^>]*)>|\*([^*]+)\*/g
const SECTION_COLOR = '#4ade80'
const RED_COLOR = '#f87171'
const YELLOW_COLOR = '#fde047'
const TAB_COLOR = '#38bdf8'
const SECOND_VOICE_COLOR = '#d8b4fe'
const SPEEDS = [200, 140, 100, 70, 45, 28, 16, 10]
const EMOJIS = ['🐢', '🐌', '🚶', '🚶‍♂️', '🏃', '🏃‍♂️', '🚀', '⚡']

function clampSpeed(speed: number): number {
  return Math.max(1, Math.min(SPEEDS.length, Math.round(speed) || 1))
}

export function renderColoredText(text: string, colors: TextColors = {}): TextSegment[] {
  const segments: TextSegment[] = []
  const palette = [colors.section ?? SECTION_COLOR, RED_COLOR, YELLOW_COLOR, colors.tab ?? TAB_COLOR]
  let last = 0
  for (const match of text.matchAll(MARKUP)) {
    const index = match.index ?? 0
    if (index > last) segments.push({ text: text.slice(last, index) })
    if (match[5] !== undefined) {
      segments.push({ text: match[5], color: colors.secondVoice ?? SECOND_VOICE_COLOR, bold: true })
    } else {
      const colorIndex = match[1] !== undefined ? 0 : match[2] !== undefined ? 1 : match[3] !== undefined ? 2 : 3
      segments.push({ text: match[colorIndex + 1], color: palette[colorIndex] })
    }
    last = index + match[0].length
  }
  if (last < text.length) segments.push({ text: text.slice(last) })
  return segments.length ? segments : [{ text }]
}

export function clampFontSize(value: number): number {
  return Math.max(10, Math.min(48, Math.round(value) || 10))
}

export function speedEmoji(speed: number): string {
  return EMOJIS[clampSpeed(speed) - 1]
}

export function speedDelay(speed: number): number {
  return SPEEDS[clampSpeed(speed) - 1]
}
