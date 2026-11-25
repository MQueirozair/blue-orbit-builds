import { afterEach, describe, expect, test, vi } from 'vitest'
import { isFeatureEnabled } from '../src/lib/featureFlags'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

describe('isFeatureEnabled', () => {
  test('defaults to true when nothing is saved', () => {
    localStorage.clear()
    expect(isFeatureEnabled('x')).toBe(true)
  })

  test('reads a saved false flag', () => {
    localStorage.setItem('mrqCifrasSettings', JSON.stringify({ x: false }))
    expect(isFeatureEnabled('x')).toBe(false)
  })

  test('uses the provided fallback when the flag is absent', () => {
    localStorage.setItem('mrqCifrasSettings', JSON.stringify({ other: true }))
    expect(isFeatureEnabled('x', false)).toBe(false)
  })

  test('falls back on invalid JSON', () => {
    localStorage.setItem('mrqCifrasSettings', 'not-json')
    expect(isFeatureEnabled('x', false)).toBe(false)
  })

  test('falls back when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage blocked')
    })
    expect(isFeatureEnabled('x', false)).toBe(false)
  })
})
