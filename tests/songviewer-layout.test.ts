import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import SongViewer from '../src/screens/SongViewer'
import { emptyDb, type DB, type Repository } from '../src/lib/db'
import { initializeRepository } from '../src/lib/store'
import type { Song } from '../src/lib/types'

class FakeRepository implements Repository {
  db: DB = emptyDb()
  async load() { return structuredClone(this.db) }
  async save(db: DB) { this.db = structuredClone(db); return true }
}

const repo = new FakeRepository()
const song: Song = {
  id: 'clone-layout', title: 'Sou Grato Por Seu Amor', artist: 'Get Worship', key: 'D', genre: '', type: 'normal',
  status: 'ready', timeSignature: '4/4', bpm: 72,
  content: '[Intro]\n  D  A\n[Verso 1]\n  Bm  G\n[Refrão]\n  D  A  Bm  G',
  playCount: 0, createdAt: '', updatedAt: '',
}

let root: Root | undefined
let host: HTMLDivElement | undefined

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn()
  repo.db = emptyDb()
  repo.db.songs = [song]
  await initializeRepository(repo)
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => {
    root?.render(createElement(MemoryRouter, { initialEntries: ['/song?id=clone-layout'] }, createElement(SongViewer)))
  })
})

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('layout imersivo da tela da cifra', () => {
  test('não mostra o cabeçalho da música com compartilhar/editar e centraliza o título', () => {
    expect(host?.querySelectorAll('h1')).toHaveLength(1)
    expect(host?.textContent).toContain('Sou Grato Por Seu Amor')
    expect(host?.textContent).not.toContain('Compartilhar')
    expect(host?.textContent).not.toContain('Editar')
    const title = host?.querySelector('h1')
    expect(title?.closest('div')?.className).toContain('text-center')
    expect(host?.querySelector('[role="toolbar"][aria-label="Barra de ferramentas da apresentação"]')).not.toBeNull()
    expect(host?.textContent).toContain('Mostrar Acordes')
    expect(host?.textContent).toContain('Tom: D')
    expect(host?.textContent).toContain('BPM: 72 · 4/4')
  })
})
