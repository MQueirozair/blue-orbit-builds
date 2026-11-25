import { describe, expect, test } from 'vitest'
import {
  isChordLineLoose,
  isChordToken,
  isSectionLine,
  normalizeForSort,
  normalizeText,
  searchInMultipleFields,
} from '../src/lib/textUtils'

describe('normalizeText', () => {
  test('lowercases, removes diacritics and trims', () => {
    expect(normalizeText('  Olá, Música  ')).toBe('ola, musica')
  })
})

describe('normalizeForSort', () => {
  test('removes leading article', () => {
    expect(normalizeForSort('O Amor')).toBe('amor')
  })
})

describe('searchInMultipleFields', () => {
  test('empty term matches everything', () => {
    expect(searchInMultipleFields('  ', 'Jesus', undefined)).toBe(true)
  })

  test('finds a term in a later field', () => {
    expect(searchInMultipleFields('joão', undefined, 'João', null)).toBe(true)
  })
})

describe('isSectionLine', () => {
  test('recognizes a bracketed section with spaces', () => {
    expect(isSectionLine(' [Refrão] ')).toBe(true)
  })
})

describe('isChordToken', () => {
  test('recognizes a chord with suffix and bass', () => {
    expect(isChordToken('C#m7/B')).toBe(true)
  })
})

describe('isChordLineLoose', () => {
  test('recognizes a line of chords', () => {
    expect(isChordLineLoose('C  G  Am')).toBe(true)
  })

  test('rejects a lyric line', () => {
    expect(isChordLineLoose(' Jesus Cristo ')).toBe(false)
  })
})
