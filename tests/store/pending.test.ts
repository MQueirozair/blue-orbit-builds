import { describe, expect, it, beforeEach } from 'vitest'
import { emptyDb } from '../../src/lib/db'
import type { DB, Repository, SyncOp } from '../../src/lib/db'
import { initializeRepository, store } from '../../src/lib/store'
import type { Song } from '../../src/lib/types'

function sampleSongInput(): Omit<Song, 'id' | 'createdAt' | 'updatedAt' | 'playCount'> {
  return {
    title: 'Músia de teste', artist: 'Artista', key: 'C', genre: 'Louvor',
    type: 'normal', status: 'ready', bpm: 90, timeSignature: '4/4', content: '[Verso]\n  C',
  }
}

class FakeRepository implements Repository {
  db: DB = emptyDb()
  saved: DB[] = []
  fail = false
  async load() { return structuredClone(this.db) }
  async save(db: DB) {
    if (this.fail) return false
    this.db = structuredClone(db)
    this.saved.push(structuredClone(db))
    return true
  }
}

describe('store com repository', () => {
  let repo: FakeRepository

  beforeEach(async () => {
    localStorage.clear()
    sessionStorage.clear()
    repo = new FakeRepository()
    await initializeRepository(repo)
  })

  it('registra operação ao editar música', async () => {
    store.addSong(sampleSongInput())
    const pending = store.pendingOps()
    expect(pending.some((op) => op.entity === 'songs' && op.kind === 'upsert')).toBe(true)
  })

  it('aplica snapshot remoto sem descartar operações pendentes', async () => {
    store.addSong(sampleSongInput())
    const before = store.pendingOps().map((op) => op.id)
    const remote = emptyDb()
    remote.songs.push({ ...sampleSongInput(), id: 'remote-1', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', playCount: 0 })
    store.applyRemote(remote)
    expect(store.get().songs.some((s) => s.id === 'remote-1')).toBe(true)
    expect(store.pendingOps().map((op) => op.id)).toEqual(before)
  })

  it('limpa pendências explicitamente', () => {
    store.addSong(sampleSongInput())
    expect(store.pendingOps().length).toBeGreaterThan(0)
    store.clearPending()
    expect(store.pendingOps()).toEqual([])
  })

  it('não perde o snapshot anterior quando o repository recusa a gravação', async () => {
    repo.fail = true
    const original = store.get().songs.length
    store.addSong(sampleSongInput())
    await Promise.resolve()
    expect(store.get().songs.length).toBe(original)
  })

  it('persiste a música pelo repository', async () => {
    store.addSong(sampleSongInput())
    await Promise.resolve()
    expect(repo.saved.at(-1)?.songs.length).toBe(store.get().songs.length)
  })
})
