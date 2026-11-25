import { describe, expect, it } from 'vitest'
import { emptyDb } from '../../src/lib/db'
import { MASTER_FILENAME, BACKUP_FOLDER, parseMaster, serializeMaster } from '../../src/lib/sync/master'

describe('master file', () => {
  it('parseMaster rejeita JSON inválido sem apagar nada', () => {
    expect(() => parseMaster('{')).toThrow('master inválido')
  })

  it('serializeMaster inclui todas as tabelas', () => {
    expect(Object.keys(serializeMaster(emptyDb()).tables)).toEqual(['songs', 'repertoires', 'groups', 'notes', 'comments', 'user'])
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

  it('expõe os nomes de arquivo e pasta do Drive', () => {
    expect(MASTER_FILENAME).toBe('mrq-cifras-master.json')
    expect(BACKUP_FOLDER).toBe('MRQ Cifras/backups')
  })
})
