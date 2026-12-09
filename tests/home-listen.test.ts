import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import Home from '../src/screens/Home'
import { emptyDb, type DB, type Repository } from '../src/lib/db'
import { initializeRepository } from '../src/lib/store'
import type { Song } from '../src/lib/types'

class FakeRepository implements Repository {
  db: DB = emptyDb()
  async load() { return structuredClone(this.db) }
  async save(db: DB) { this.db = structuredClone(db); return true }
}

const repo = new FakeRepository()
let host: HTMLDivElement
let root: Root

function song(id: string, title: string, playCount = 0, lastUsedAt?: string): Song {
  return {
    id, title, artist: 'Artista', key: 'C', genre: '', type: 'normal', status: 'ready',
    timeSignature: '4/4', bpm: 120, youtubeUrl: '', content: '[Verso]\nC G',
    playCount, lastUsedAt, createdAt: '', updatedAt: '',
  }
}

async function render(songs: Song[]) {
  repo.db = emptyDb()
  repo.db.user = {
    ...repo.db.user,
    name: 'Teste',
    birthDate: '1990-01-01',
    phone: '(11) 99999-9999',
    profileCompletedAt: '2026-01-01T00:00:00.000Z',
  }
  repo.db.songs = songs
  await initializeRepository(repo)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => {
    root.render(createElement(MemoryRouter, { initialEntries: ['/home'] }, createElement(Home)))
  })
}

const listenLinks = () => [...(host?.querySelectorAll<HTMLAnchorElement>('a') ?? [])]
  .filter((a) => (a.textContent ?? '').trim() === 'Ouvir')

beforeEach(() => { Element.prototype.scrollIntoView = vi.fn() })

afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
})

describe('atalho Ouvir na home', () => {
  test('existe apenas um botão Ouvir', async () => {
    await render([song('s1', 'Primeira', 2, '2026-11-20T10:00:00.000Z')])
    expect(listenLinks()).toHaveLength(1)
  })

  test('abre automaticamente a última música tocada', async () => {
    await render([
      song('s1', 'Primeira', 9, '2026-11-20T10:00:00.000Z'),
      song('s2', 'Segunda', 1, '2026-11-27T10:00:00.000Z'),
    ])
    expect(listenLinks()[0]?.getAttribute('href')).toBe('/song?id=s2')
  })

  test('sem último uso escolhe a música mais tocada', async () => {
    await render([song('s1', 'Primeira', 3), song('s2', 'Segunda', 7)])
    expect(listenLinks()[0]?.getAttribute('href')).toBe('/song?id=s2')
  })

  test('sem músicas leva à lista de músicas', async () => {
    await render([])
    expect(listenLinks()[0]?.getAttribute('href')).toBe('/mysongs')
  })
})
