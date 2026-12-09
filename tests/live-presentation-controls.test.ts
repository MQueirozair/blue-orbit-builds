import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { LiveSetlist } from '../src/screens/Repertoires'
import { emptyDb, type DB, type Repository } from '../src/lib/db'
import { initializeRepository } from '../src/lib/store'
import type { Song } from '../src/lib/types'

class FakeRepository implements Repository {
  db: DB = emptyDb()
  async load() { return structuredClone(this.db) }
  async save(db: DB) { this.db = structuredClone(db); return true }
}

const repo = new FakeRepository()

function song(id: string, title: string): Song {
  return {
    id, title, artist: 'Artista', key: 'C', genre: '', type: 'normal', status: 'ready',
    timeSignature: '4/4', bpm: 120, youtubeUrl: '',
    content: '[Intro]\n  C G\n[Verso]\n  Am F', playCount: 0, createdAt: '', updatedAt: '',
  }
}

beforeEach(async () => {
  const songs = [song('s1', 'Primeira'), song('s2', 'Segunda')]
  repo.db = emptyDb()
  repo.db.songs = songs
  repo.db.repertoires = [{
    id: 'rep-1', name: 'Apresentação', description: '', eventDate: '', location: '', leader: '',
    category: '', isPublic: false, tags: [], songs: songs.map((s) => ({ songId: s.id, transpose: 0, notes: '' })),
    createdAt: '', updatedAt: '',
  }]
  await initializeRepository(repo)
})

let root: Root | undefined
let host: HTMLDivElement | undefined

function render() {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => {
    root?.render(createElement(MemoryRouter, { initialEntries: ['/live?id=rep-1'] },
      createElement(LiveSetlist)))
  })
}

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
  localStorage.clear()
})

describe('controles da Apresentação', () => {
  test('usa só ícones, com dica explicativa no hover', () => {
    render()
    const previous = host?.querySelector<HTMLElement>('[aria-label="Música anterior"]')
    const next = host?.querySelector<HTMLElement>('[aria-label="Próxima música"]')
    const exit = host?.querySelector<HTMLElement>('[aria-label="Sair da apresentação"]')

    for (const button of [previous, next, exit]) {
      expect(button, 'botão da apresentação').not.toBeNull()
      expect(button?.querySelector('svg'), 'ícone do botão').not.toBeNull()
      expect(button?.textContent?.trim(), 'botão sem texto visível').toBe('')
      expect(button?.getAttribute('title'), 'dica no hover').toBeTruthy()
    }
    const toolbar = host?.querySelector<HTMLElement>('[role="toolbar"]')
    expect(toolbar?.textContent).not.toContain('Anterior')
    expect(toolbar?.textContent).not.toContain('Próxima →')
    expect(toolbar?.textContent).not.toContain('Sair')
  })

  test('avança para a próxima música ao clicar no ícone', () => {
    render()
    const next = host?.querySelector<HTMLElement>('[aria-label="Próxima música"]')
    act(() => { next?.click() })
    expect(host?.querySelector('h1')?.textContent).toBe('Segunda')
  })
})
