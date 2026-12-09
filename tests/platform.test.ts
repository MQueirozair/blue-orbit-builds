import { afterEach, describe, expect, test, vi } from 'vitest'
import { signInWithGoogle } from '../src/lib/auth'
import { isNativeApp, NATIVE_LOGIN_HINT } from '../src/lib/platform'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('app instalado (Capacitor)', () => {
  test('no navegador não é tratado como app nativo', () => {
    expect(isNativeApp()).toBe(false)
  })

  test('detecta pelo isNativePlatform do bridge', () => {
    vi.stubGlobal('Capacitor', { isNativePlatform: () => true })
    expect(isNativeApp()).toBe(true)
  })

  test('detecta pelo getPlatform quando isNativePlatform não existe', () => {
    vi.stubGlobal('Capacitor', { getPlatform: () => 'android' })
    expect(isNativeApp()).toBe(true)
    vi.stubGlobal('Capacitor', { getPlatform: () => 'web' })
    expect(isNativeApp()).toBe(false)
  })

  test('o login com Google recusa no APK e explica o caminho pelo site', async () => {
    vi.stubGlobal('Capacitor', { isNativePlatform: () => true })
    await expect(signInWithGoogle(true)).rejects.toThrow(NATIVE_LOGIN_HINT)
    expect(NATIVE_LOGIN_HINT).toContain('navegador')
  })
})
