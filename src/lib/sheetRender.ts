// Caminho único de renderização da cifra: seção verde, acordes laranja e letra branca.
import { CHORD_RE, parseSheet, type SheetLine } from './chords'
import { renderColoredText, type TextSegment } from './display'

export type SheetColors = {
  section: string
  chorus: string
  chord: string
  text: string
  tab: string
  secondVoice: string
  note: string
}

export const SHEET_COLORS: SheetColors = {
  section: '#4ade80',
  chorus: '#4ade80',
  chord: '#fb923c',
  text: '#FFFFFF',
  tab: '#38bdf8',
  secondVoice: '#d8b4fe',
  note: '#D1D5DB',
}

export function sheetColors(colors: Partial<SheetColors> = {}): SheetColors {
  return { ...SHEET_COLORS, ...colors }
}

export function sheetLineColor(line: SheetLine, colors: Partial<SheetColors> = {}): string {
  const palette = sheetColors(colors)
  if (line.kind === 'lyric' && /^\s*;/.test(line.text)) return palette.note
  if (line.kind === 'section') return /refr|coro/i.test(line.text) ? palette.chorus : palette.section
  if (line.kind === 'chord') return palette.chord
  return palette.text
}

export function sheetTextSegments(text: string, colors: Partial<SheetColors> = {}): TextSegment[] {
  const palette = sheetColors(colors)
  if (/^\s*;/.test(text)) {
    return [{ text: text.replace(/^\s*;\s*/, ''), color: palette.note, italic: true }]
  }
  return renderColoredText(text, {
    tab: palette.tab, secondVoice: palette.secondVoice, section: palette.section,
  }).map((segment) => ({ ...segment, color: segment.color ?? palette.text }))
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char] ?? char)
}

export function sheetHtml(content: string, colors: Partial<SheetColors> = {}): string {
  const palette = sheetColors(colors)
  return parseSheet(content).map((line) => {
    const color = sheetLineColor(line, palette)
    if (line.kind === 'blank') return '<div class="line">&nbsp;</div>'
    if (line.kind === 'section') return `<div class="line" style="color:${color}">${escapeHtml(line.text)}</div>`
    if (line.kind === 'chord') {
      const rendered = line.text.replace(new RegExp(CHORD_RE.source, 'g'), (chord) =>
        `<span style="color:${palette.chord}">${escapeHtml(chord)}</span>`)
      return `<div class="line" style="color:${color}">${rendered}</div>`
    }
    const rendered = sheetTextSegments(line.text, palette).map((segment) =>
      `<span style="color:${segment.color ?? palette.text}${segment.bold ? ';font-weight:700' : ''}${segment.italic ? ';font-style:italic' : ''}">${escapeHtml(segment.text)}</span>`).join('')
    return `<div class="line" style="color:${color}">${rendered}</div>`
  }).join('')
}
