import { describe, expect, it } from 'vitest'
import { emptyDb } from '../../src/lib/db'
import { mergeSnapshots } from '../../src/lib/sync/merge'
import type { Song } from '../../src/lib/types'

const song = (id: string, title: string, updatedAt: string): Song => ({
  id, title, artist: 'Artista', key: 'G', genre: 'Louvor', type: 'normal',
  status: 'ready', timeSignature: '4/4', content: 'C G', playCount: 0,
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt,
})

describe('mergeSnapshots', () => {
  it('preserva edição local quando remote é mais antigo', () => {
    const local = emptyDb()
    local.songs.push(song('s1', 'Versão local', '2026-11-25T10:00:00.000Z'))
    const remote = emptyDb()
    remote.songs.push(song('s1', 'Versão remota', '2026-11-24T10:00:00.000Z'))

    const result = mergeSnapshots(local, remote)

    expect(result.db.songs[0].title).toBe('Versão local')
    expect(result.conflicts).toHaveLength(0)
  })

  it('aceita remote mais novo e registra conflito', () => {
    const local = emptyDb()
    local.songs.push(song('s1', 'Versão local', '2026-11-24T10:00:00.000Z'))
    const remote = emptyDb()
    remote.songs.push(song('s1', 'Versão remota', '2026-11-25T10:00:00.000Z'))

    const result = mergeSnapshots(local, remote)

    expect(result.db.songs[0].title).toBe('Versão remota')
    expect(result.conflicts).toEqual([{
      entity: 'songs', recordId: 's1',
      localAt: '2026-11-24T10:00:00.000Z',
      remoteAt: '2026-11-25T10:00:00.000Z',
      winner: 'remote',
    }])
  })

  it('empate vence local', () => {
    const local = emptyDb()
    local.songs.push(song('s1', 'Versão local', '2026-11-25T10:00:00.000Z'))
    const remote = emptyDb()
    remote.songs.push(song('s1', 'Versão remota', '2026-11-25T10:00:00.000Z'))

    const result = mergeSnapshots(local, remote)

    expect(result.db.songs[0].title).toBe('Versão local')
    expect(result.conflicts).toHaveLength(0)
  })

  it('aceita snapshot local antigo sem churchEvents', () => {
    const local = emptyDb() as ReturnType<typeof emptyDb> & { churchEvents?: unknown[] }
    delete local.churchEvents
    const remote = emptyDb()

    const result = mergeSnapshots(local as ReturnType<typeof emptyDb>, remote)

    expect(result.db.churchEvents).toEqual([])
    expect(result.db.songs).toEqual([])
  })
})
