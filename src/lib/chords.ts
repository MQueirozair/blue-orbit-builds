// Clean-room chord engine: 12-tone transposition, 36 keys, width-preserving line edits.
import { createElement, type ReactNode } from 'react'

export const KEYS = [
  'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B',
  'Cm', 'C#m', 'Dm', 'D#m', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'A#m', 'Bm',
  'Cb', 'Db', 'Eb', 'Fb', 'Gb', 'Ab', 'Bb', 'B', 'C', 'D', 'F', 'G',
]

const SEMI: Record<string, number> = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, Fb: 4, Esharp: 5,
  F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11, Cb: 11,
}
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']

// Raiz, acidente, sufixo (inclui convenções com M maiúsculo) e baixo opcional.
const CHORD_SUFFIXES = [
  'm7b5', 'mMaj7', 'maj7', 'Maj7', 'maj9', 'Maj9', '7b13', '7#11', '7b9', '7#9', '7b5',
  '7M', '6M', '9M', 'M7', 'M9', 'sus4', 'sus2', 'add9', 'dim', 'aug', 'min', 'mi', 'Maj', 'maj',
  'm7', 'm9', 'm6', 'ø7', '°7', 'Δ7', 'm', 'M', 'ø', '°', 'Δ', '[+]', '5', '6', '7', '9', '11', '13',
  '1', '2', '3', '4', '8', '10', '12',
]
const CHORD_SUFFIX = `((?:${CHORD_SUFFIXES.join('|')})?(?:\\([^)]+\\))?)`
const CHORD_ROOT = '([A-G])([#b]?)'
const CHORD_BASS = '(?:\\/([A-G][#b]?))?'
export const CHORD_RE = new RegExp(`${CHORD_ROOT}${CHORD_SUFFIX}${CHORD_BASS}`, 'g')
export const CHORD_TOKEN_RE = new RegExp(`^${CHORD_ROOT}${CHORD_SUFFIX}${CHORD_BASS}$`)

export function transposeChord(token: string, semitones: number, useFlat = false): string {
  const m = /^([A-G])([#b]?)(.*?)(?:\/([A-G][#b]?))?$/.exec(token.trim())
  if (!m) return token
  const [, root, acc, suffix = '', bass] = m
  const base = SEMI[root + acc]
  if (base === undefined) return token
  const names = useFlat ? FLAT : SHARP
  const next = names[((base + semitones) % 12 + 12) % 12]
  if (!bass) return next + suffix
  const bassBase = SEMI[bass]
  return next + suffix + '/' + (bassBase === undefined ? bass : names[((bassBase + semitones) % 12 + 12) % 12])
}

function isChordLine(line: string): boolean {
  const tokens = line.trim().split(/\s+/).filter(Boolean)
  if (!tokens.length) return false
  const valid = tokens.filter((token) => CHORD_TOKEN_RE.test(token))
  return valid.length / tokens.length >= 0.6
}

function replacePreservingWidth(line: string, pairs: { start: number; end: number; to: string }[]): string {
  let out = ''
  let cursor = 0
  for (const p of pairs) {
    if (p.start < cursor) continue
    out += line.slice(cursor, p.start)
    const oldLen = p.end - p.start
    let delta = p.to.length - oldLen
    let after = p.end
    if (delta > 0) {
      while (delta > 0 && after < line.length && line[after] === ' ') { after++; delta-- }
    }
    out += p.to
    if (delta < 0) out += ' '.repeat(-delta)
    cursor = after
  }
  return out + line.slice(cursor)
}

export type Notation = 'auto' | 'sharp' | 'flat'

export function keyName(key: string, semitones: number, notation: Notation = 'auto'): string {
  const base = SEMI[key.replace(/m$/, '')]
  if (base === undefined) return key
  const names = notation === 'flat' ? FLAT : notation === 'sharp' ? SHARP
    : (/b/.test(key) || ['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb'].includes(key) ? FLAT : SHARP)
  return names[((base + semitones) % 12 + 12) % 12] + (/m$/.test(key) ? 'm' : '')
}

const INLINE_CHORD_RE = /\[([^\][\n]+)\]/g

/** Transpõe acordes escritos inline na letra, no formato `[G]Canta`. */
function transposeInlineChords(line: string, semitones: number, useFlat: boolean): string {
  let out = ''
  let cursor = 0
  for (const m of line.matchAll(INLINE_CHORD_RE)) {
    const start = m.index ?? 0
    const inner = m[1].trim()
    if (!CHORD_TOKEN_RE.test(inner)) continue
    out += line.slice(cursor, start) + `[${transposeChord(inner, semitones, useFlat)}]`
    cursor = start + m[0].length
  }
  return cursor ? out + line.slice(cursor) : line
}

export function transposeSheet(content: string, semitones: number, key = 'C', notation: Notation = 'auto'): string {
  if (!semitones && notation === 'auto') return content
  const useFlat = notation === 'flat' || (notation === 'auto' && (/b/.test(key) || ['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb'].includes(key)))
  return content.split('\n').map((line) => {
    if (!isChordLine(line)) return transposeInlineChords(line, semitones, useFlat)
    const pairs: { start: number; end: number; to: string }[] = []
    for (const m of line.matchAll(CHORD_RE)) {
      pairs.push({ start: m.index ?? 0, end: (m.index ?? 0) + m[0].length, to: transposeChord(m[0], semitones, useFlat) })
    }
    return replacePreservingWidth(line, pairs)
  }).join('\n')
}

export type SheetLine = { kind: 'section' | 'chord' | 'lyric' | 'blank'; text: string; chords: string[] }

export function parseSheet(content: string): SheetLine[] {
  return content.split('\n').map((text) => {
    const trimmed = text.trim()
    if (!trimmed) return { kind: 'blank', text, chords: [] } as SheetLine
    if (/^\[[^\]]+\]$/.test(trimmed)) return { kind: 'section', text, chords: [] } as SheetLine
    if (isChordLine(text)) return { kind: 'chord', text, chords: [...text.matchAll(CHORD_RE)].map((m) => m[0]) } as SheetLine
    return { kind: 'lyric', text, chords: [] } as SheetLine
  })
}

export function renderChordLine(line: string) {
  const parts: ReactNode[] = []
  let cursor = 0
  for (const m of line.matchAll(CHORD_RE)) {
    if (m.index > cursor) parts.push(line.slice(cursor, m.index))
    parts.push(createElement('span', { className: 'chord-token', key: m.index }, m[0]))
    cursor = m.index + m[0].length
  }
  if (cursor < line.length) parts.push(line.slice(cursor))
  return parts
}

export const CHORD_QUALITIES = ['', 'm', '7', 'm7', 'maj7', '7M', 'M7', '6M', 'M', 'sus4', 'sus2', 'add9', 'dim', 'aug', '5', '9']
export const ROOTS = SHARP

export function buildChordCatalog() {
  const out: { name: string; quality: string; root: string }[] = []
  for (const root of ROOTS) for (const q of CHORD_QUALITIES) out.push({ name: root + q, quality: q || 'maior', root })
  return out
}
