import { describe, expect, it } from 'vitest'
import { emptyDb } from '../../src/lib/db'
import { parseMaster, serializeMaster } from '../../src/lib/sync/master'

describe('master file', () => {
  it('parseMaster rejeita JSON inválido sem apagar nada', () => {
    expect(() => parseMaster('{')).toThrow('master inválido')
  })

  it('serializeMaster inclui todas as tabelas', () => {
    expect(Object.keys(serializeMaster(emptyDb()).tables)).toEqual(['songs', 'repertoires', 'groups', 'notes', 'comments', 'churchEvents', 'user'])
  })

  it('roundtrip preserva eventos da igreja', () => {
    const db = emptyDb()
    db.churchEvents.push({
      id: 'ev1', title: 'Culto', date: '2026-12-25', startTime: '09:30', location: 'Santuário',
      category: 'culto', createdAt: '2026-11-29T00:00:00.000Z',
    })
    const parsed = parseMaster(JSON.stringify(serializeMaster(db)))
    expect(parsed.churchEvents[0].title).toBe('Culto')
  })

  it('roundtrip preserva músicas e perfil', () => {
    const db = emptyDb()
    db.songs.push({
      id: 's1', title: 'Caminho', artist: 'MRQ', key: 'G', genre: 'Louvor', type: 'normal',
      status: 'ready', timeSignature: '4/4', content: '[Verso]\nG', playCount: 0,
      createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-02T00:00:00.000Z',
    })
    db.user.name = 'Marcelo'
    const parsed = parseMaster(JSON.stringify(serializeMaster(db)))
    expect(parsed.songs[0].title).toBe('Caminho')
    expect(parsed.user.name).toBe('Marcelo')
    expect(parsed.pending).toEqual([])
  })

  it('rejeita schemaVersion diferente e updatedAt inválido', () => {
    const valid = serializeMaster(emptyDb())
    expect(() => parseMaster(JSON.stringify({ ...valid, schemaVersion: 2 }))).toThrow('master inválido')
    expect(() => parseMaster(JSON.stringify({ ...valid, updatedAt: 'ontem' }))).toThrow('master inválido')
  })
})
