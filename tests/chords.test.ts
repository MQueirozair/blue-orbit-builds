import { describe, expect, test } from 'vitest'
import { buildChordCatalog, CHORD_RE, parseSheet, transposeSheet } from '../src/lib/chords'
import { sheetHtml } from '../src/lib/sheetRender'
import { isChordToken } from '../src/lib/textUtils'

describe('reconhecimento de acordes', () => {
  test('reconhece sufixos com M maiúsculo e extensões entre parênteses', () => {
    expect([...'D7M A7M Cmaj7 Cm7 CM7 C6M C7M(9)/E'.matchAll(CHORD_RE)].map((match) => match[0])).toEqual([
      'D7M', 'A7M', 'Cmaj7', 'Cm7', 'CM7', 'C6M', 'C7M(9)/E',
    ])
  })

  test('classifica a linha como cifra e guarda o acorde completo', () => {
    expect(parseSheet('  D7M  A7M')).toEqual([
      { kind: 'chord', text: '  D7M  A7M', chords: ['D7M', 'A7M'] },
    ])
  })

  test('mantém palavras da letra começadas com A ou E como texto', () => {
    expect(parseSheet('Amor E Eterno')[0].kind).toBe('lyric')
    expect(parseSheet('E Amor')[0].kind).toBe('lyric')
  })

  test('ainda reconhece acordes abertos alinhados', () => {
    expect(parseSheet('  A  E  D')[0].kind).toBe('chord')
  })

  test('transpõe sem perder o sufixo', () => {
    expect(transposeSheet('D7M  A7M', 2)).toBe('E7M  B7M')
  })

  test('pinta o acorde inteiro no HTML de impressão', () => {
    expect(sheetHtml('D7M')).toContain('<span style="color:#fb923c">D7M</span>')
  })

  test('inclui acordes com M no catálogo', () => {
    expect(buildChordCatalog().some((chord) => chord.name === 'D7M')).toBe(true)
  })

  test('detecção auxiliar aceita D7M', () => {
    expect(isChordToken('D7M')).toBe(true)
  })

  test('reconhece acordes com extensões numéricas como A2 e B4', () => {
    expect(parseSheet('  A2      B4')).toEqual([
      { kind: 'chord', text: '  A2      B4', chords: ['A2', 'B4'] },
    ])
    expect(isChordToken('A2')).toBe(true)
    expect(isChordToken('B4')).toBe(true)
  })

  test('transpõe e pinta acordes com extensões numéricas', () => {
    expect(transposeSheet('A2  B4', 2)).toBe('B2  C#4')
    expect(sheetHtml('A2')).toContain('<span style="color:#fb923c">A2</span>')
  })
})

describe('acordes inline na letra', () => {
  test('transpõe acordes entre colchetes sem mexer no texto', () => {
    expect(transposeSheet('[G]Canta a canção [Em]comigo', 2)).toBe('[A]Canta a canção [F#m]comigo')
    expect(transposeSheet('[C#m7]Vem', -1)).toBe('[Cm7]Vem')
  })

  test('não transpõe nomes de seção entre colchetes', () => {
    expect(transposeSheet('[Refrão]', 2)).toBe('[Refrão]')
    expect(transposeSheet('[Verso 2]', 5)).toBe('[Verso 2]')
  })

  test('transpõe o acorde inline sem mexer na letra seguinte', () => {
    expect(transposeSheet('[C]A [F]B', 1)).toBe('[C#]A [F#]B')
  })
})
