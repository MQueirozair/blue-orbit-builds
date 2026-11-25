import { describe, expect, test } from 'vitest'
import { mapSong, mapSourceFiles, isoFromEpoch } from '../scripts/import-mapper.mjs'

describe('isoFromEpoch', () => {
  test('converts epoch milliseconds to ISO', () => {
    expect(isoFromEpoch(1762340000000)).toBe(new Date(1762340000000).toISOString())
  })

  test('returns null for invalid values', () => {
    expect(isoFromEpoch('abc')).toBeNull()
    expect(isoFromEpoch(null)).toBeNull()
  })
})

describe('mapSong', () => {
  test('maps backup fields to the online schema', () => {
    const song = mapSong({
      id: 'abc123',
      title: 'Eis que Estou a Porta',
      artist: 'Fernandinho',
      key: 'Gm',
      genre: 'gospel',
      type: 'Normal',
      bpm: 130,
      meter: '4/4',
      capo: 2,
      duration: '05:10',
      level: 'Média',
      youtube: 'https://youtu.be/example',
      content: '[Verso]\nC G',
      sync: [],
      createdAt: 1762340000000,
      updatedAt: 1762340100000,
    })

    expect(song).toMatchObject({
      id: 'abc123',
      title: 'Eis que Estou a Porta',
      artist: 'Fernandinho',
      key: 'Gm',
      genre: 'gospel',
      type: 'normal',
      bpm: 130,
      time_signature: '4/4',
      capo: 2,
      duration: '05:10',
      level: 'Média',
      youtube_url: 'https://youtu.be/example',
      content: '[Verso]\nC G',
      created_at: new Date(1762340000000).toISOString(),
      updated_at: new Date(1762340100000).toISOString(),
    })
    expect(song).not.toHaveProperty('sync')
    expect(song).not.toHaveProperty('meter')
    expect(song).not.toHaveProperty('youtube')
  })
})

describe('mapSourceFiles', () => {
  test('reads content from both string and object entries', () => {
    const rows = mapSourceFiles({
      'base44/config.jsonc': { content: 'config' },
      'README.md': 'readme',
    })

    expect(rows).toEqual([
      { path: 'base44/config.jsonc', content: 'config' },
      { path: 'README.md', content: 'readme' },
    ])
  })
})
