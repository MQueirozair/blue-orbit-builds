import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import MySongs from '../src/screens/MySongs'
import { emptyDb, type DB, type Repository } from '../src/lib/db'
import { initializeRepository } from '../src/lib/store'
import type { Song } from '../src/lib/types'

class FakeRepository implements Repository {
  db: DB = emptyDb()
  async load() { return structuredClone(this.db) }
  async save(db: DB) { this.db = structuredClone(db); return true }
}

const repo = new FakeRepository()
let host: HTMLElement
let root: Root

const content = [
  ...Array.from({ length: 20 }, (_, i) => `INICIO-${i + 1}`),
  ...Array.from({ length: 20 }, (_, i) => `MEIO-${i + 1}`),
  ...Array.from({ length: 20 }, (_, i) => `FIM-${i + 1}`),
].join('\n')

function song(): Song {
  return {
    id: 's1', title: 'Música de Teste', artist: 'Artista', key: 'C', genre: '', type: 'normal', status: 'ready',
    timeSignature: '4/4', bpm: 120, youtubeUrl: '', content, playCount: 0, createdAt: '', updatedAt: '',
  }
}

function hover(el: Element | null, type: 'mouseover' | 'mouseout') {
  act(() => { el?.dispatchEvent(new MouseEvent(type, { bubbles: true })) })
}

beforeEach(async () => {
  repo.db = emptyDb()
  repo.db.songs = [song()]
  await initializeRepository(repo)
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => {
    root.render(createElement(MemoryRouter, { initialEntries: ['/mysongs'] }, createElement(MySongs)))
  })
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

describe('pré-visualização da cifra ao passar o mouse', () => {
  test('mostra as 20 primeiras e as 20 últimas linhas e esconde ao sair', () => {
    const link = [...host.querySelectorAll('a')].find((a) => a.textContent === 'Música de Teste')
    expect(host.querySelector('[data-song-preview]')).toBeNull()
    hover(link ?? null, 'mouseover')
    const preview = host.querySelector<HTMLElement>('[data-song-preview]')
    expect(preview).not.toBeNull()
    const text = preview?.textContent ?? ''
    expect(text).toContain('INICIO-1')
    expect(text).toContain('INICIO-20')
    expect(text).toContain('FIM-1')
    expect(text).toContain('FIM-20')
    expect(text).not.toContain('MEIO-10')
    expect(text).toContain('20 linhas ocultas')
    hover(link ?? null, 'mouseout')
    expect(host.querySelector('[data-song-preview]')).toBeNull()
  })

  test('não é um link clicável e não intercepta o mouse', () => {
    const link = [...host.querySelectorAll('a')].find((a) => a.textContent === 'Música de Teste')
    hover(link ?? null, 'mouseover')
    const preview = host.querySelector<HTMLElement>('[data-song-preview]')
    expect(preview?.className).toContain('pointer-events-none')
    expect(preview?.querySelector('a')).toBeNull()
  })
})
