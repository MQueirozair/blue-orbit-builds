import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resolveRepository } from '../../src/lib/db'

describe('seleção do adaptador mobile', () => {
  beforeEach(() => {
    delete (window as any).mrqDb
    delete (window as any).Capacitor
  })

  it('escolhe MobileRepository quando Capacitor está presente', () => {
    ;(window as any).Capacitor = { isNativePlatform: () => true }
    expect(resolveRepository().constructor.name).toBe('MobileRepository')
  })

  it('prefere NativeRepository no Electron', () => {
    ;(window as any).mrqDb = { load: vi.fn(), save: vi.fn() }
    expect(resolveRepository().constructor.name).toBe('NativeRepository')
  })

  it('usa WebRepository na web', () => {
    expect(resolveRepository().constructor.name).toBe('WebRepository')
  })
})
