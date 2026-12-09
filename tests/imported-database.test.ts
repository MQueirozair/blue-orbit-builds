import { beforeEach, describe, expect, test } from 'vitest'
import type { DB, Song } from '../src/lib/types'
import { store } from '../src/lib/store'
import {
  connectImportedDatabase,
  importedApplied,
  isImportedDb,
  loadImportedDb,
} from '../src/lib/db/imported'

function song(id: string, title: string): Song {
  return {
    id, title, artist: 'Artista do Banco', key: 'C', genre: 'Louvor', type: 'normal',
    status: 'ready', timeSignature: '4/4', bpm: 90, youtubeUrl: '',
    content: '[Verso]\n C G', playCount: 0, createdAt: '2025-11-05T10:00:00.000Z',
    updatedAt: '2025-11-05T10:00:00.000Z',
  }
}

function snapshot(rows: Song[]): DB {
  return {
    songs: rows,
    repertoires: [],
    groups: [],
    notes: [],
    comments: [],
    zoomLocked: true,
    user: { name: 'Banco', email: 'banco@mrqcifras.local', role: 'user' },
    pending: [],
    sync: {},
  }
}

const loader = async () => ({ default: snapshot([song('db-1', 'Cifra do Banco')]) })

beforeEach(() => {
  localStorage.clear()
  store.reset()
})

describe('ligar o app à base de dados importada', () => {
  test('acrescenta as cifras do banco e preserva os repertórios locais', async () => {
    const before = store.get()
    expect(before.songs.map((s) => s.title)).toContain('Caminho de Luz')

    const outcome = await connectImportedDatabase({ loader, force: true })

    expect(outcome).toEqual({ connected: true, songs: 1 })
    const after = store.get()
    expect(after.songs.some((s) => s.id === 'db-1')).toBe(true)
    expect(after.songs).toHaveLength(before.songs.length + 1)
    expect(after.repertoires).toEqual(before.repertoires)
    expect(after.user).toEqual(before.user)
  })

  test('grava a marca e não reimporta na próxima abertura', async () => {
    const first = await connectImportedDatabase({ loader })
    expect(first.connected).toBe(true)
    expect(importedApplied()).toBe(true)

    const count = store.get().songs.length
    const second = await connectImportedDatabase({ loader })
    expect(second).toEqual({ connected: false, songs: 0, reason: 'already' })
    expect(store.get().songs).toHaveLength(count)
  })

  test('mesclar de novo não duplica cifras já presentes', async () => {
    await connectImportedDatabase({ loader, force: true })
    const count = store.get().songs.length
    await connectImportedDatabase({ loader, force: true })
    expect(store.get().songs).toHaveLength(count)
  })

  test('recusa conteúdo inválido sem tocar no estado', async () => {
    const before = store.get().songs.length
    const outcome = await connectImportedDatabase({
      loader: async () => ({ default: { songs: 'nada' } }),
      force: true,
    })
    expect(outcome).toEqual({ connected: false, songs: 0, reason: 'invalid' })
    expect(store.get().songs).toHaveLength(before)
    expect(importedApplied()).toBe(false)
  })

  test('falha de carregamento é silenciosa', async () => {
    const outcome = await connectImportedDatabase({
      loader: async () => { throw new Error('offline') },
      force: true,
    })
    expect(outcome).toEqual({ connected: false, songs: 0, reason: 'load' })
  })
})

describe('isImportedDb', () => {
  test('aceita um snapshot completo', () => {
    expect(isImportedDb(snapshot([song('a', 'A')]))).toBe(true)
  })

  test('rejeita banco sem cifras', () => {
    expect(isImportedDb(snapshot([]))).toBe(false)
  })

  test('rejeita cifra sem conteúdo', () => {
    const broken = snapshot([{ ...song('a', 'A'), content: 3 as unknown as string }])
    expect(isImportedDb(broken)).toBe(false)
  })
})

describe('loadImportedDb', () => {
  test('aceita módulo JSON com default', async () => {
    const db = await loadImportedDb(loader)
    expect(db?.songs).toHaveLength(1)
  })

  test('aceita o objeto direto, sem default', async () => {
    const db = await loadImportedDb(async () => snapshot([song('b', 'B')]))
    expect(db?.songs[0].title).toBe('B')
  })

  test('devolve null quando o carregador falha', async () => {
    const db = await loadImportedDb(async () => { throw new Error('sem arquivo') })
    expect(db).toBeNull()
  })
})
