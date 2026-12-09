// Mesa de Retalhos — lógica pura: separar trechos, alinhar tons e costurar a cifra.
import { CHORD_TOKEN_RE, parseSheet, transposeChord } from './chords'
import type { Song } from './types'

export type MashupSlot = {
  id: string
  songId: string
  title: string
  artist: string
  key: string
  content: string
}

export type MashupPiece = {
  id: string
  label: string
  section: string
  text: string
  fromTitle: string
  fromKey: string
  slotId: string
  from: number
  to: number
  originalFrom: number
  originalTo: number
  includeInOutput: boolean
}

export type MashupState = {
  slots: MashupSlot[]
  pieces: MashupPiece[]
  targetKey: string
  title: string
  titleManual: boolean
  separator: '+' | '/'
}

export const MAX_SLOTS = 6

export function norm(value: string): string {
  return String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
}

export function uid(prefix = 'p'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`
}

const SEMI: Record<string, number> = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6,
  G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11,
}
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

/** Distância mais curta entre duas tônicas (o mesmo algoritmo do editor standalone). */
export function intervalBetween(fromKey: string, toKey: string): number {
  const a = SEMI[String(fromKey || 'C').replace(/m$/, '')]
  const b = SEMI[String(toKey || 'C').replace(/m$/, '')]
  if (a === undefined || b === undefined) return 0
  let diff = (b - a + 12) % 12
  if (diff > 6) diff -= 12
  return diff
}

export function transposeLabel(key: string, semitones: number): string {
  const base = SEMI[String(key || 'C').replace(/m$/, '')]
  if (base === undefined) return key
  return NAMES[((base + semitones) % 12 + 12) % 12] + (/m$/.test(key) ? 'm' : '')
}

function isChordToken(token: string): boolean {
  return CHORD_TOKEN_RE.test(token.replace(/[()|,]/g, ''))
}

/** Transpõe só acordes: linhas de acorde mantêm as colunas; letra pura fica intacta. */
export function transposeText(text: string, semitones: number, keyHint = 'C'): string {
  if (!semitones) return String(text || '')
  const flat = /b/.test(keyHint) || ['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb'].includes(keyHint.replace(/m$/, ''))
  const convert = (token: string) => {
    const clean = token.replace(/[()|,]/g, '')
    const next = isChordToken(clean) ? transposeChord(clean, semitones, flat) : token
    return token.replace(clean, next)
  }
  return String(text || '').split('\n').map((line) => {
    const trimmed = line.trim()
    if (!trimmed || /^[;#]/.test(trimmed) || /^\[[^\]]*\]$/.test(trimmed)) return line
    const tokens = line.match(/\S+/g) || []
    if (!tokens.length) return line
    const chords = tokens.filter((t) => isChordToken(t))
    if (!chords.length) return line
    const ratio = chords.length / tokens.length
    if (ratio >= 0.6) {
      let out = ''
      const re = /\S+/g
      let m: RegExpExecArray | null
      while ((m = re.exec(line))) {
        if ((m.index ?? 0) > out.length) out += ' '.repeat((m.index ?? 0) - out.length)
        out += convert(m[0])
      }
      return out
    }
    if (chords.length >= 2 || tokens.some((t) => isChordToken(t) && t.length > 2)) {
      return line.replace(/\S+/g, convert)
    }
    return line
  }).join('\n')
}

export type SourcePiece = { name: string; text: string; from: number; to: number }

function trimRange(lines: string[]): { lines: string[]; from: number; to: number } {
  let from = 0
  let to = lines.length - 1
  while (from <= to && !lines[from].trim()) from++
  while (to >= from && !lines[to].trim()) to--
  return { lines: lines.slice(from, to + 1), from, to }
}

/** Separa uma cifra em trechos nomeados; sem seções, blocos de 8 linhas. */
export function splitPieces(content: string): SourcePiece[] {
  const all = String(content || '').split('\n')
  const pieces: SourcePiece[] = []
  let current: { name: string; start: number; lines: string[] } | null = null

  all.forEach((line, index) => {
    const marker = /^\s*\[([^\]]+)\]\s*$/.exec(line)
    if (marker) {
      if (current) pieces.push(makeSourcePiece(current, index - 1))
      current = { name: marker[1].trim(), start: index, lines: [] }
      return
    }
    if (current) current.lines.push(line)
  })
  if (current) pieces.push(makeSourcePiece(current, all.length - 1))
  if (pieces.length) return pieces.filter((p) => p.text.trim())

  const blocks: SourcePiece[] = []
  const clean = all.filter((l) => l.trim())
  for (let i = 0; i < clean.length; i += 8) {
    const chunk = clean.slice(i, i + 8)
    if (chunk.length) blocks.push({ name: `Bloco ${blocks.length + 1}`, text: chunk.join('\n'), from: i, to: i + chunk.length - 1 })
  }
  return blocks
}

function makeSourcePiece(current: { name: string; start: number; lines: string[] }, end: number): SourcePiece {
  const trimmed = trimRange(current.lines)
  return {
    name: current.name,
    text: trimmed.lines.join('\n'),
    from: current.start + 1 + trimmed.from,
    to: current.start + 1 + trimmed.to,
  }
}

export function previewLines(text: string, count = 2): string[] {
  const parsed = parseSheet(String(text || ''))
  const lines = parsed.filter((l) => l.kind !== 'blank').map((l) => l.text)
  const lyrics = parsed.filter((l) => l.kind === 'lyric').map((l) => l.text)
  const chosen = lyrics.length ? lyrics.slice(0, count) : lines.slice(0, count)
  return chosen.length ? chosen.map((line) => line.trim()) : ['(sem letra)']
}

export function pieceTranspose(piece: MashupPiece, targetKey: string): { text: string; semitones: number } {
  const semitones = intervalBetween(piece.fromKey, targetKey)
  return { text: transposeText(piece.text, semitones, targetKey), semitones }
}

export function buildOutput(pieces: MashupPiece[], targetKey: string, withSource = false): {
  content: string; key: string; count: number
} {
  const active = pieces.filter((p) => p.includeInOutput)
  const labels = new Map<string, number>()
  active.forEach((p) => labels.set(p.label, (labels.get(p.label) ?? 0) + 1))
  const content = active.map((p) => {
    const label = (labels.get(p.label) ?? 0) > 1 || withSource ? `${p.label} · ${p.fromTitle}` : p.label
    return `[${label}]\n${pieceTranspose(p, targetKey).text}`
  }).join('\n\n').replace(/\n{3,}/g, '\n\n').trim()
  return { content, key: targetKey, count: active.length }
}

/** Faixa de linhas do trecho selecionado dentro da costura completa. */
export function outputRangeForPiece(pieces: MashupPiece[], targetKey: string, pieceId: string): [number, number] | null {
  const active = pieces.filter((p) => p.includeInOutput)
  const index = active.findIndex((p) => p.id === pieceId)
  if (index < 0) return null

  const labels = new Map<string, number>()
  active.forEach((p) => labels.set(p.label, (labels.get(p.label) ?? 0) + 1))
  const lines = buildOutput(pieces, targetKey).content.split('\n')
  const starts: number[] = []
  const seen = new Map<string, number>()

  for (let i = 0; i < active.length; i++) {
    const piece = active[i]
    const name = (labels.get(piece.label) ?? 0) > 1 ? `${piece.label} · ${piece.fromTitle}` : piece.label
    const needle = `[${name}]`
    const wanted = seen.get(needle) ?? 0
    let found = -1
    for (let line = i === 0 ? 0 : starts[i - 1] + 1; line < lines.length; line++) {
      if (lines[line] !== needle) continue
      const count = seen.get(needle) ?? 0
      if (count === wanted) { found = line; seen.set(needle, count + 1); break }
    }
    starts.push(found)
  }

  const start = starts[index]
  if (start < 0) return null
  let end = lines.length - 1
  for (let i = index + 1; i < starts.length; i++) {
    if (starts[i] > start) { end = starts[i] - 1; break }
  }
  while (end > start && !lines[end].trim()) end -= 1
  return [start, end]
}

export function uniqueNames(values: string[]): string[] {
  const seen = new Set<string>()
  return values.filter((value) => {
    const key = norm(value)
    if (!key || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** Título automático a partir dos slots (ou acrescenta novos títulos ao título manual). */
export function syncTitle(slots: MashupSlot[], separator: '+' | '/', titleManual: boolean, current: string): string {
  const names = uniqueNames(slots.map((s) => s.title))
  if (!titleManual) return names.join(` ${separator} `) || 'Costura'
  const next = names.filter((name) => norm(current).indexOf(norm(name)) < 0)
  return [...(current.trim() ? [current.trim()] : []), ...next].join(` ${separator} `) || 'Costura'
}

export function makeSlot(song: Song): MashupSlot {
  return {
    id: uid('slot'),
    songId: song.id,
    title: song.title || 'Sem título',
    artist: song.artist || '',
    key: song.key || 'C',
    content: song.content || '',
  }
}

export function makePiece(slot: MashupSlot, piece: SourcePiece): MashupPiece {
  return {
    id: uid('piece'), label: piece.name, section: piece.name, text: piece.text,
    fromTitle: slot.title, fromKey: slot.key, slotId: slot.id,
    from: piece.from, to: piece.to, originalFrom: piece.from, originalTo: piece.to,
    includeInOutput: true,
  }
}

export function duplicatePiece(piece: MashupPiece): MashupPiece {
  return { ...piece, id: uid('piece'), from: piece.from, to: piece.to }
}

/** Ajusta início/fim sem deixar o trecho vazio; linha de acorde viaja com a letra. */
export function stepPiece(piece: MashupPiece, slots: MashupSlot[], side: 'from' | 'to', direction: -1 | 1): MashupPiece {
  const slot = slots.find((s) => s.id === piece.slotId)
  const universe = (slot?.content || piece.text).split('\n')
  let from = side === 'from' ? piece.from + direction : piece.from
  let to = side === 'to' ? piece.to + direction : piece.to
  if (from < 0 || to >= universe.length || from > to) return piece
  const lines = universe.slice(from, to + 1)
  while (lines.length > 1 && !lines[0].trim()) { lines.shift(); from++ }
  while (lines.length > 1 && !lines[lines.length - 1].trim()) { lines.pop(); to-- }
  if (!lines.some((l) => l.trim())) return piece
  return { ...piece, from, to, text: lines.join('\n') }
}
