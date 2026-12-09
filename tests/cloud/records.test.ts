import { describe, expect, test } from 'vitest'
import { emptyDb } from '../../src/lib/db'
import {
  dbToRecords, dedupeRecords, recordsToDb, rowsToRecords, recordKey, USER_RECORD_ID,
} from '../../src/lib/cloud/records'

function dbWithSong() {
  const db = emptyDb()
  db.songs = [{
    id: 'song-1', title: 'Grande é o Senhor', artist: 'Adoração', key: 'G', genre: 'Adoração',
    type: 'normal', status: 'ready', timeSignature: '4/4', content: '[G]Grande é o Senhor',
    playCount: 0, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-02-01T00:00:00.000Z',
  }]
  db.user = { ...db.user, name: 'Marcelo', email: 'mrqstudio@gmail.com', updatedAt: '2026-03-01T00:00:00.000Z' }
  return db
}

describe('registros do Supabase', () => {
  test('o perfil vira um registro único e as cifras mantêm o id', () => {
    const records = dbToRecords(dbWithSong())
    const song = records.find((r) => r.entity === 'songs')
    const user = records.find((r) => r.entity === 'user')
    expect(song).toMatchObject({ recordId: 'song-1', updatedAt: '2026-02-01T00:00:00.000Z' })
    expect(user).toMatchObject({ recordId: USER_RECORD_ID, updatedAt: '2026-03-01T00:00:00.000Z' })
  })

  test('exclusões sobem como tombstone', () => {
    const db = dbWithSong()
    db.songs[0] = { ...db.songs[0], deletedAt: '2026-02-02T00:00:00.000Z' }
    const song = dbToRecords(db).find((r) => r.entity === 'songs')
    expect(song?.deletedAt).toBe('2026-02-02T00:00:00.000Z')
  })

  test('linhas do banco espelham deleted_at e client_updated_at no JSON', () => {
    const [record] = rowsToRecords([{
      entity: 'songs', record_id: 'song-1', data: { id: 'song-1', title: 'X' },
      client_updated_at: '2026-02-01T00:00:00.000Z', deleted_at: '2026-02-03T00:00:00.000Z',
    }])
    expect(record.data.deletedAt).toBe('2026-02-03T00:00:00.000Z')
    expect(record.data.updatedAt).toBe('2026-02-01T00:00:00.000Z')
  })

  test('ida e volta preserva cifra e perfil', () => {
    const records = dbToRecords(dbWithSong())
    const db = recordsToDb(records)
    expect(db.songs).toHaveLength(1)
    expect(db.songs[0]).toMatchObject({ id: 'song-1', title: 'Grande é o Senhor' })
    expect(db.user).toMatchObject({ name: 'Marcelo', email: 'mrqstudio@gmail.com' })
  })

  test('a mesma chave não é enviada duas vezes', () => {
    const base = dbWithSong()
    const older = dbToRecords(base)
    const newer = dbToRecords({ ...base, user: { ...base.user, name: 'Novo' } })
    const merged = dedupeRecords([...older, ...newer])
    const users = merged.filter((r) => recordKey(r.entity, r.recordId) === recordKey('user', USER_RECORD_ID))
    expect(users).toHaveLength(1)
    expect(users[0].data.name).toBe('Novo')
  })
})
