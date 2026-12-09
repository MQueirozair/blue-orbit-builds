import { describe, expect, test } from 'vitest'
import { ageFromBirthDate } from '../src/lib/age'

describe('idade calculada pela data de nascimento', () => {
  test('já fez aniversário este ano', () => {
    expect(ageFromBirthDate('1990-05-10', new Date(2026, 10, 29))).toBe(36)
  })

  test('aniversário é hoje', () => {
    expect(ageFromBirthDate('1990-11-29', new Date(2026, 10, 29))).toBe(36)
  })

  test('ainda não fez aniversário este ano', () => {
    expect(ageFromBirthDate('1990-12-03', new Date(2026, 10, 29))).toBe(35)
  })

  test('ignora data vazia, inválida ou futura', () => {
    expect(ageFromBirthDate('', new Date(2026, 10, 29))).toBeNull()
    expect(ageFromBirthDate('não é data', new Date(2026, 10, 29))).toBeNull()
    expect(ageFromBirthDate('2090-01-01', new Date(2026, 10, 29))).toBeNull()
  })
})
