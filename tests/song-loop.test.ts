import { describe, expect, test } from 'vitest'
import { buildLoopSegments, loopDelays, sectionRanges } from '../src/lib/songLoop'
import type { SheetLine } from '../src/lib/chords'

const lines: SheetLine[] = [
  { kind: 'section', text: '[Intro]', chords: [] },
  { kind: 'chord', text: 'C', chords: ['C'] },
  { kind: 'lyric', text: 'ena', chords: [] },
  { kind: 'section', text: '[Verso]', chords: [] },
  { kind: 'chord', text: 'G', chords: ['G'] },
  { kind: 'lyric', text: 'lena', chords: [] },
]

describe('loop de trecho', () => {
  test('encontra intervalos das seções', () => {
    expect(sectionRanges(lines)).toEqual([
      { name: 'Intro', start: 0, end: 3 },
      { name: 'Verso', start: 3, end: 6 },
    ])
  })

  test('monta as linhas do trecho escolhido', () => {
    expect(buildLoopSegments(lines, 1, 2)).toEqual([1, 2])
    expect(buildLoopSegments(lines, 4, 99)).toEqual([4, 5])
    expect(loopDelays[3]).toBe(1200)
    expect(loopDelays[5]).toBe(400)
  })
})
