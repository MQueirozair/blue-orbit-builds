import { describe, expect, test } from 'vitest'
import { autoScrollAllowed, scrollDelay } from '../src/lib/autoScroll'

describe('velocidade do auto-scroll', () => {
  test('faz clamp da velocidade e mantém atraso decrescente', () => {
    expect(scrollDelay(1)).toBe(200)
    expect(scrollDelay(8)).toBe(10)
    expect(scrollDelay(0)).toBe(200)
    expect(scrollDelay(99)).toBe(10)
  })
})

describe('quando o auto-scroll roda', () => {
  test('funciona no modo leitura, não só no palco', () => {
    expect(autoScrollAllowed('reading', true, true)).toBe(true)
    expect(autoScrollAllowed('performance', true, true)).toBe(true)
  })

  test('respeita a configuração e o botão desligado', () => {
    expect(autoScrollAllowed('reading', false, true)).toBe(false)
    expect(autoScrollAllowed('reading', true, false)).toBe(false)
  })
})
