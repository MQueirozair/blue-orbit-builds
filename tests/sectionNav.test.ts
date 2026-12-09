import { describe, expect, test } from 'vitest'
import { sectionColor, abbreviateSection, withOpacity, getSectionNavOpacity } from '../src/lib/sectionNav'

describe('section navigation helpers', () => {
  test('uses distinct colors for known sections and a default for unknown ones', () => {
    expect(sectionColor('Intro')).not.toBe(sectionColor('Refrão'))
    expect(sectionColor('Refrão')).not.toBe(sectionColor('Ponte'))
    expect(sectionColor('xyz')).toBe('#2b313a')
  })

  test('numera sempre verso, refrão, pré-refrão e ponte', () => {
    expect(abbreviateSection({ name: 'Verso' })).toBe('V1')
    expect(abbreviateSection({ name: 'Primeira Parte' })).toBe('V1')
    expect(abbreviateSection({ name: 'Refrão', occurrence: 1 })).toBe('REF1')
    expect(abbreviateSection({ name: 'Refrão', occurrence: 2 })).toBe('REF2')
    expect(abbreviateSection({ name: 'Ponte', occurrence: 1 })).toBe('PON1')
  })

  test('abreviações não numeradas só recebem número quando repetidas', () => {
    expect(abbreviateSection({ name: 'Intro' })).toBe('INT')
    expect(abbreviateSection({ name: 'Final' })).toBe('FIN')
    expect(abbreviateSection({ name: 'Solo', occurrence: 2 })).toBe('SOL2')
  })

  test('converts hex to rgba and clamps opacity to a minimum of 10', () => {
    expect(withOpacity('#00FF7F', 50)).toBe('rgba(0, 255, 127, 0.5)')
    expect(withOpacity('#00FF7F', 0)).toBe('rgba(0, 255, 127, 0.1)')
  })

  test('falls back to 85 when settings JSON is invalid', () => {
    localStorage.setItem('mrqCifrasSettings', 'not-json')
    expect(getSectionNavOpacity()).toBe(85)
  })
})
