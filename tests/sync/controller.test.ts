import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => {
  const db = () => ({
    songs: [] as any[],
    repertoires: [] as any[],
    groups: [] as any[],
    notes: [] as any[],
    comments: [] as any[],
    zoomLocked: false,
    user: { name: 'Músico', email: 'musico@mrqcifras.local', role: 'user' },
    pending: [] as any[],
    sync: {} as Record<string, unknown>,
  })

  const local = db()
  local.songs.push({
    id: 's1', title: 'Edição local', artist: '', key: 'C', genre: '', type: 'normal',
    status: 'ready', timeSignature: '4/4', content: '', playCount: 0,
    createdAt: '2026-11-24T00:00:00.000Z', updatedAt: '2026-11-25T10:00:00.000Z',
  })
  local.pending.push({
    id: 'op1', entity: 'songs', recordId: 's1', kind: 'upsert' as const,
    at: '2026-11-25T10:00:00.000Z',
  })

  const remoteOld = db()
  remoteOld.songs.push({
    id: 's1', title: 'Cifra antiga do Drive', artist: '', key: 'C', genre: '', type: 'normal',
    status: 'ready', timeSignature: '4/4', content: '', playCount: 0,
    createdAt: '2026-11-23T00:00:00.000Z', updatedAt: '2026-11-24T00:00:00.000Z',
  })

  return {
    local,
    remoteOld,
    applyRemote: vi.fn(),
    clearPending: vi.fn(),
    downloadMaster: vi.fn(),
    uploadMaster: vi.fn(),
    createBackupCopy: vi.fn(),
    authorize: vi.fn(),
  }
})

vi.mock('../../src/lib/store', () => ({
  store: {
    get: () => mocks.local,
    pendingOps: () => mocks.local.pending.slice(),
    applyRemote: (db: any) => {
      mocks.applyRemote(db)
      mocks.local = { ...db, pending: mocks.local.pending }
    },
    clearPending: () => {
      mocks.clearPending()
      mocks.local = { ...mocks.local, pending: [] }
    },
  },
}))

vi.mock('../../src/lib/sync/drive', () => ({
  downloadMaster: (...args: unknown[]) => mocks.downloadMaster(...args),
  uploadMaster: (...args: unknown[]) => mocks.uploadMaster(...args),
  createBackupCopy: (...args: unknown[]) => mocks.createBackupCopy(...args),
  DriveConflictError: class DriveConflictError extends Error {
    remote: unknown
    revisionId: string
    constructor(remote: unknown, revisionId: string) {
      super('conflito no Drive')
      this.name = 'DriveConflictError'
      this.remote = remote
      this.revisionId = revisionId
    }
  },
}))

vi.mock('../../src/lib/sync/oauth', () => ({
  authorize: () => mocks.authorize(),
}))

import { syncNow } from '../../src/lib/sync/controller'

describe('controlador de sincronização', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.local.pending = [{
      id: 'op1', entity: 'songs', recordId: 's1', kind: 'upsert' as const,
      at: '2026-11-25T10:00:00.000Z',
    }]
    mocks.local.songs[0].title = 'Edição local'
    mocks.authorize.mockResolvedValue({ accessToken: 'token', expiresAt: Date.now() + 60_000 })
    mocks.downloadMaster.mockResolvedValue({ db: mocks.remoteOld, revisionId: 'r1' })
    mocks.uploadMaster.mockRejectedValue(new Error('offline'))
    mocks.createBackupCopy.mockResolvedValue(undefined)
  })

  it('aplica pending antes do upload e não limpa a fila se upload falhar', async () => {
    const result = await syncNow()

    expect(result.status).toBe('error')
    expect(mocks.applyRemote).toHaveBeenCalledTimes(1)
    expect(mocks.applyRemote.mock.calls[0][0].songs[0].title).toBe('Edição local')
    expect(mocks.uploadMaster).toHaveBeenCalledTimes(1)
    expect(mocks.clearPending).not.toHaveBeenCalled()
    expect(mocks.local.pending.length).toBeGreaterThan(0)
  })
})
