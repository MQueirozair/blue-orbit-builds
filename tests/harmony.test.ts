import { describe, expect, test } from 'vitest'
import { chordToDegree, extractSheetChords, harmonicField } from '../src/lib/harmony'

describe('harmonia da cifra', () => {
  test('campo harmônico maior', () => {
    expect(harmonicField('C')).toEqual([
      { degree: 'I', chord: 'C' },
      { degree: 'ii', chord: 'Dm' },
      { degree: 'iii', chord: 'Em' },
      { degree: 'IV', chord: 'F' },
      { degree: 'V', chord: 'G' },
      { degree: 'vi', chord: 'Am' },
      { degree: 'vii°', chord: 'Bdim' },
    ])
  })

  test('campo harmônico menor', () => {
    expect(harmonicField('Am')).toEqual([
      { degree: 'i', chord: 'Am' },
      { degree: 'ii°', chord: 'Bdim' },
      { degree: 'III', chord: 'C' },
      { degree: 'iv', chord: 'Dm' },
      { degree: 'v', chord: 'Em' },
      { degree: 'VI', chord: 'F' },
      { degree: 'VII', chord: 'G' },
    ])
  })

  test('converte acordes em graus', () => {
    expect(chordToDegree('G7', 'C')).toBe('V')
    expect(chordToDegree('Bdim', 'C')).toBe('vii°')
    expect(chordToDegree('D/F#', 'C')).toBe('ii')
    expect(chordToDegree('H7', 'C')).toBeNull()
  })

  test('extrai acordes únicos das linhas de cifra', () => {
    expect(extractSheetChords('C G\nletra\nAm\nC')).toEqual(['C', 'G', 'Am'])
  })
})
