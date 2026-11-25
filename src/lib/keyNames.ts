export const ALL_KEYS: string[] = [
  'C',
  'C#/Db',
  'D',
  'D#/Eb',
  'E',
  'F',
  'F#/Gb',
  'G',
  'G#/Ab',
  'A',
  'A#/Bb',
  'B'
]

const NOTE_TO_INDEX: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  Fb: 4,
  'E#': 5,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
  Cb: 11,
  'B#': 0
}

export function keyToIndex(key: string): number {
  const first = (key || '').split('/')[0].trim()
  return NOTE_TO_INDEX[first] ?? 0
}

export function normalizeKey(key: string): string {
  return ALL_KEYS[keyToIndex(key)]
}

export function semitoneOffset(from: string, to: string): number {
  return (keyToIndex(to) - keyToIndex(from) + 12) % 12
}
