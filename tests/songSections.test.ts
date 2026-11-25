import { describe, expect, it } from 'vitest'
import { parseSongSections } from '../src/lib/songSections'

describe('parseSongSections', () => {
  it('numbers repeated sections and keeps the original name in the label', () => {
    const result = parseSongSections('[Refrão]\nC G\n[Verso]\nAm\n[Refrão]\nF')

    expect(result).toEqual([
      { key: 'Refrão#1', name: 'Refrão', occurrence: 1, label: 'Refrão' },
      { key: 'Verso#1', name: 'Verso', occurrence: 1, label: 'Verso' },
      { key: 'Refrão#2', name: 'Refrão', occurrence: 2, label: 'Refrão 2' },
    ])
  })

  it('ignores empty section markers and normal lyric lines', () => {
    expect(parseSongSections('[ ]\nC G\n[RefrãoFinal]\nF')).toEqual([
      { key: 'RefrãoFinal#1', name: 'RefrãoFinal', occurrence: 1, label: 'RefrãoFinal' },
    ])
  })

  it('preserves spaces in section names', () => {
    const result = parseSongSections('[Refrão 2]\nC')

    expect(result[0].name).toBe('Refrão 2')
    expect(result[0].key).toBe('Refrão 2#1')
  })
})
