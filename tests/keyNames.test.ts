import { describe, expect, test } from 'vitest'
import { ALL_KEYS, keyToIndex, normalizeKey, semitoneOffset } from '../src/lib/keyNames'

describe('keyNames', () => {
  test('has twelve enharmonic key names', () => {
    expect(ALL_KEYS).toHaveLength(12)
    expect(ALL_KEYS).toContain('C#/Db')
  })

  test('maps key to chromatic index', () => {
    expect(keyToIndex('A#/Bb')).toBe(10)
    expect(keyToIndex('')).toBe(0)
  })

  test('normalizes flats and enharmonics', () => {
    expect(normalizeKey('Db')).toBe('C#/Db')
  })

  test('computes forward and wrapped semitone offsets', () => {
    expect(semitoneOffset('C', 'G')).toBe(7)
    expect(semitoneOffset('G', 'C')).toBe(5)
    expect(semitoneOffset('C', 'C')).toBe(0)
  })
})
