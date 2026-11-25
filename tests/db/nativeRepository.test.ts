import { beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyDb } from '../../src/lib/db/repository'
import { NativeRepository, createRepository } from '../../src/lib/db'
import { WebRepository } from '../../src/lib/db/webRepository'

const bridge = {
  load: vi.fn(),
  save: vi.fn(),
}

describe('NativeRepository', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    bridge.load.mockResolvedValue(null)
    bridge.save.mockResolvedValue(true)
    Object.defineProperty(window, 'mrqDb', { value: bridge, configurable: true, writable: true })
  })

  it('carrega e salva pelo preload quando disponível', async () => {
    const repo = new NativeRepository()
    const db = emptyDb()
    expect(await repo.save(db)).toBe(true)
    expect(bridge.save).toHaveBeenCalledTimes(1)
    expect(await repo.load()).toEqual(db)
    expect(bridge.load).toHaveBeenCalledTimes(1)
  })

  it('devolve banco vazio quando o IPC não tem dados', async () => {
    expect(await new NativeRepository().load()).toEqual(emptyDb())
  })

  it('não propaga falha de gravação', async () => {
    bridge.save.mockRejectedValueOnce(new Error('sqlite indisponível'))
    expect(await new NativeRepository().save(emptyDb())).toBe(false)
  })

  it('createRepository escolhe o adaptador nativo no Electron e o web na web', () => {
    expect(createRepository()).toBeInstanceOf(NativeRepository)
    Reflect.deleteProperty(window, 'mrqDb')
    expect(createRepository()).toBeInstanceOf(WebRepository)
  })
})
