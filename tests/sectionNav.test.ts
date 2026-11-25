import { describe, expect, test } from 'vitest'
import { sectionColor, abbreviateSection, withOpacity, getSectionNavOpacity } from '../src/lib/sectionNav'

describe('section navigation helpers', () => {
  test('uses distinct colors for known sections and a default for unknown ones', () => {
    expect(sectionColor('Intro')).not.toBe(sectionColor('Refrão'))
    expect(sectionColor('Refrão')).not.toBe(sectionColor('Ponte'))
    expect(sectionColor('xyz')).toBe('#2b313a')
  })

  test('abbreviates repeated chorus and plain verse', () => {
    expect(abbreviateSection({ name: 'Refrão 2' })).toBe('REF 2')
    expect(abbreviateSection({ name: 'Verso' })).toBe('V')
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
