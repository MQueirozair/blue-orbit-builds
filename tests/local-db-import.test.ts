import { describe, expect, test } from 'vitest'
import { buildLocalDb, mapLocalSong } from '../scripts/local-db-mapper.mjs'

describe('mapLocalSong', () => {
  test('converte o backup do Base44 para o formato local da store', () => {
    const song = mapLocalSong({
      id: 'abc123',
      title: 'Eis que Estou a Porta',
      artist: 'Fernandinho',
      key: 'Gm',
      genre: 'Louvor',
      type: 'Normal',
      bpm: 72,
      meter: '4/4',
      youtube: 'https://youtu.be/exemplo',
      content: '[Verso]\n  Gm  F\n  Texto',
      createdAt: 1752544005553,
      updatedAt: 1752544005553,
    })

    expect(song.id).toBe('abc123')
    expect(song.type).toBe('normal')
    expect(song.status).toBe('ready')
    expect(song.timeSignature).toBe('4/4')
    expect(song.youtubeUrl).toBe('https://youtu.be/exemplo')
    expect(song.playCount).toBe(0)
    expect(song.createdAt).toBe(new Date(1752544005553).toISOString())
  })

  test('mantém medleys e preenche campos ausentes com segurança', () => {
    const song = mapLocalSong({ id: 'm1', title: 'Medley', type: 'Medley', content: '[Verso]\n  C' })
    expect(song.type).toBe('medley')
    expect(song.timeSignature).toBe('4/4')
    expect(song.artist).toBe('')
    expect(song.content).toBe('[Verso]\n  C')
  })
})

describe('buildLocalDb', () => {
  test('produz um DB válido para store.importJson', () => {
    const db = buildLocalDb({
      songs: {
        a: { id: 'a', title: 'Primeira', content: '[Verso]\n  C' },
        b: { id: 'b', title: 'Segunda', content: '[Verso]\n  D' },
      },
    })

    expect(db.songs).toHaveLength(2)
    expect(db.repertoires).toEqual([])
    expect(db.groups).toEqual([])
    expect(db.notes).toEqual([])
    expect(db.comments).toEqual([])
    expect(db.pending).toEqual([])
    expect(db.sync).toEqual({})
  })

  test('rejeita backup sem músicas', () => {
    expect(() => buildLocalDb({ songs: {} })).toThrow(/sem músicas/i)
  })
})
