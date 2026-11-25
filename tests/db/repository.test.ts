import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { WebRepository, emptyDb } from '../../src/lib/db'

describe('WebRepository', () => {
  it('persiste e recarrega DB com pending', async () => {
    const repo = new WebRepository('test-key')
    const db = emptyDb()
    db.pending.push({ id: 'op1', entity: 'songs', recordId: 's1', kind: 'upsert', at: '2026-11-25T00:00:00Z' })

    expect(await repo.save(db)).toBe(true)
    expect((await repo.load()).pending[0].id).toBe('op1')
  })
})
