import { describe, expect, test } from 'vitest'
import { scrollDelay } from '../src/lib/autoScroll'

describe('velocidade do auto-scroll', () => {
  test('faz clamp da velocidade e mantém atraso decrescente', () => {
    expect(scrollDelay(1)).toBe(200)
    expect(scrollDelay(8)).toBe(10)
    expect(scrollDelay(0)).toBe(200)
    expect(scrollDelay(99)).toBe(10)
  })
})
