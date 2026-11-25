import { beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyDb } from '../../src/lib/db'
import { MASTER_FILENAME, serializeMaster } from '../../src/lib/sync/master'
import type { DriveSession } from '../../src/lib/sync/oauth'
import { createBackupCopy, downloadMaster, DriveConflictError, uploadMaster } from '../../src/lib/sync/drive'

const session: DriveSession = { accessToken: 'token-de-teste', expiresAt: Date.now() + 60_000 }
const master = serializeMaster(emptyDb())

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

describe('drive', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('baixa o mestre com sua revisão', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(json({ files: [{ id: 'file-1', revision: 'rev-7' }] }))
      .mockResolvedValueOnce(new Response(JSON.stringify(master), { status: 200 })))

    const result = await downloadMaster(session)
    expect(result).not.toBeNull()
    expect(result!.revisionId).toBe('rev-7')
    expect(result!.db.songs).toEqual([])
  })

  it('devolve null quando o mestre não existe', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(json({ files: [] })))
    expect(await downloadMaster(session)).toBeNull()
  })

  it('expõe a revisão remota quando o Drive responde 409', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(json({}, 409))
      .mockResolvedValueOnce(json({ files: [{ id: 'file-1', revision: 'rev-new' }] }))
      .mockResolvedValueOnce(new Response(JSON.stringify(master), { status: 200 })))

    await expect(uploadMaster(session, master, 'rev-1')).rejects.toMatchObject({
      name: 'DriveConflictError',
      revisionId: 'rev-new',
    })
  })

  it('cria cópia datada do backup', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(json({ id: 'backup-1' }))
    vi.stubGlobal('fetch', fetchMock)

    await createBackupCopy(session, master, '2026-11-25T10:30:00.000Z')
    const body = String(fetchMock.mock.calls[0][1]?.body)
    expect(body).toContain('mrq-cifras-20261125-103000.json')
    expect(body).toContain('MRQ Cifras/backups')
  })
})
