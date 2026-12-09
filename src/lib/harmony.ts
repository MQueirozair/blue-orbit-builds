// Campo harmônico diatônico e conversão de acordes em graus, calculados localmente.
import { parseSheet } from './chords'

export type HarmonicFieldEntry = { degree: string; chord: string }

const SEMI: Record<string, number> = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, Fb: 4,
  F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11, Cb: 11,
}
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']

const MAJOR_DEGREES = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']
const MAJOR_INTERVALS = [0, 2, 4, 5, 7, 9, 11]
const MAJOR_QUALITIES = ['', 'm', 'm', '', '', 'm', 'dim']

const MINOR_DEGREES = ['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII']
const MINOR_INTERVALS = [0, 2, 3, 5, 7, 8, 10]
const MINOR_QUALITIES = ['m', 'dim', '', 'm', 'm', '', '']

function rootValue(token: string): number | undefined {
  const match = /^([A-G])([#b]?)/.exec(token.trim())
  return match ? SEMI[match[1] + match[2]] : undefined
}

export function harmonicField(key: string): HarmonicFieldEntry[] {
  const minor = /m$/.test(key)
  const root = key.replace(/m$/, '')
  const base = SEMI[root]
  if (base === undefined) return []
  const names = /b/.test(root) || ['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb'].includes(root) ? FLAT : SHARP
  const degrees = minor ? MINOR_DEGREES : MAJOR_DEGREES
  const intervals = minor ? MINOR_INTERVALS : MAJOR_INTERVALS
  const qualities = minor ? MINOR_QUALITIES : MAJOR_QUALITIES
  return degrees.map((degree, i) => ({
    degree,
    chord: names[(base + intervals[i]) % 12] + qualities[i],
  }))
}

export function chordToDegree(chord: string, key: string): string | null {
  const value = rootValue(chord)
  if (value === undefined) return null
  return harmonicField(key).find((entry) => rootValue(entry.chord) === value)?.degree ?? null
}

export function extractSheetChords(content: string): string[] {
  const found: string[] = []
  for (const line of parseSheet(content)) {
    if (line.kind !== 'chord') continue
    for (const chord of line.chords) {
      if (!found.includes(chord)) found.push(chord)
    }
  }
  return found
}

const CHROMATIC_ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

export type KeySuggestion = { key: string; confidence: number }

export function suggestKey(content: string, options?: { keyHint?: string }): KeySuggestion | null {
  const chords = extractSheetChords(content)
  if (!chords.length) return null
  const roots = chords.map((chord) => chord.replace(/[^A-G#b].*$/, '').trim()).filter(Boolean)
  if (!roots.length) return null
  let best: KeySuggestion | null = null
  for (const root of CHROMATIC_ROOTS) {
    for (const minor of [false, true]) {
      const key = root + (minor ? 'm' : '')
      const fieldRoots = new Set(harmonicField(key).map((entry) => entry.chord.replace(/[^A-G#b].*$/, '').trim()))
      let matched = 0
      for (const chordRoot of roots) {
        if (fieldRoots.has(chordRoot)) matched += 1
      }
      const confidence = matched / roots.length
      if (!best || confidence > best.confidence) best = { key, confidence }
    }
  }
  if (!best || best.confidence <= 0.45) return null
  if (options?.keyHint && best.key === options.keyHint) return null
  return best
}
