import { describe, expect, it } from 'vitest'
import { parseSongSections, scrollToSongSection } from '../src/lib/songSections'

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

describe('scrollToSongSection', () => {
  it('rola até a ocorrência correta de uma seção repetida', () => {
    const el = document.createElement('div')
    Object.defineProperties(el, { scrollHeight: { value: 1000 }, clientHeight: { value: 200 } })
    const text = '[Refrão]\nC G\n[Verso]\nAm\n[Refrão]\nF'
    const second = parseSongSections(text).find((s) => s.key === 'Refrão#2')!

    expect(scrollToSongSection(el, text, second)).toBe(true)
    expect(el.scrollTop).toBeGreaterThan(0)
  })

  it('retorna false sem elemento, sem marcador ou sem área rolável', () => {
    const el = document.createElement('div')
    const first = parseSongSections('[Intro]\nC')[0]

    expect(scrollToSongSection(null, '[Intro]\nC', first)).toBe(false)
    expect(scrollToSongSection(el, '[Intro]\nC', first)).toBe(false)
    expect(scrollToSongSection(el, 'C G', first)).toBe(false)
  })
})
