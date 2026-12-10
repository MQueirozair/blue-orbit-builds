import { act, createElement, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import SongEditor from '../src/components/SongEditor'
import Shared from '../src/screens/Shared'
import { AISongFinder, TransposeTool } from '../src/screens/Misc'
import { emptyDb, type DB, type Repository } from '../src/lib/db'
import { initializeRepository } from '../src/lib/store'
import { encodeShare } from '../src/lib/share'
import type { Repertoire, Song } from '../src/lib/types'

const content = '[Intro]\n  C G\n[Verso]\n  Am F'

const song: Song = {
  id: 'AAAAAAAAAAA', title: 'Música de teste', artist: 'Artista', key: 'C', genre: '', type: 'normal',
  status: 'ready', timeSignature: '4/4', bpm: 120, content, playCount: 0, createdAt: '', updatedAt: '',
}

class FakeRepository implements Repository {
  db: DB = emptyDb()
  async load() { return structuredClone(this.db) }
  async save(db: DB) { this.db = structuredClone(db); return true }
}

const repo = new FakeRepository()

async function seed() {
  repo.db = emptyDb()
  repo.db.songs = [song]
  await initializeRepository(repo)
}

let root: Root | undefined
let host: HTMLDivElement | undefined

function mount(element: ReactElement) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => { root?.render(element) })
}

function bar() {
  return host?.querySelector('[aria-label="Partes da música"]') as HTMLElement | null
}

function fillTextarea(value: string) {
  const textarea = host?.querySelector('textarea') as HTMLTextAreaElement
  expect(textarea).not.toBeNull()
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set
  act(() => {
    setter?.call(textarea, value)
    textarea.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

beforeEach(async () => {
  localStorage.clear()
  await seed()
})

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
  localStorage.clear()
})

describe('controles de partes nos demais consumidores da cifra', () => {
  test('editor mostra o menu de partes na prévia e seleciona o verso', () => {
    mount(createElement(SongEditor, { value: content, onChange: () => {} }))
    expect(host?.querySelector('[aria-label="Partes da cifra"]')).toBeNull()
    const verse = bar()?.querySelector('[title="Verso"]') as HTMLElement
    expect(bar()).not.toBeNull()
    act(() => { verse.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(verse.getAttribute('aria-pressed')).toBe('true')
  })

  test('cifra compartilhada abre com a barra de partes', () => {
    const rep: Repertoire = {
      id: 'rep-1', name: 'Música de teste', description: '', eventDate: '', location: '', leader: '',
      category: '', isPublic: false, tags: [], songs: [{ songId: song.id, transpose: 0, notes: '' }],
      createdAt: '', updatedAt: '',
    }
    const db = emptyDb()
    db.songs = [song]
    const token = encodeShare(rep, db)
    mount(createElement(MemoryRouter, { initialEntries: [`/shared?d=${encodeURIComponent(token)}`] },
      createElement(Shared)))
    const button = host?.querySelector('[aria-label="Ver cifra de Música de teste"]') as HTMLElement
    expect(button).not.toBeNull()
    act(() => { button.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(bar()).not.toBeNull()
  })

  test('TransposeTool mostra a barra na cifra resultante', () => {
    mount(createElement(MemoryRouter, null, createElement(TransposeTool)))
    const select = host?.querySelector('select') as HTMLSelectElement
    expect(select).not.toBeNull()
    act(() => {
      select.value = song.id
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(bar()).not.toBeNull()
  })

  test('AISongFinder mostra a barra na letra limpa', () => {
    mount(createElement(MemoryRouter, null, createElement(AISongFinder)))
    const tab = [...host!.querySelectorAll('[role="tab"]')].find((el) => el.textContent === 'Limpar letras') as HTMLElement
    expect(tab).not.toBeNull()
    act(() => { tab.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    fillTextarea(content)
    expect(bar()).not.toBeNull()
  })

  test('AISongFinder abre a importação por link', () => {
    mount(createElement(MemoryRouter, null, createElement(AISongFinder)))
    const onlineTab = [...host!.querySelectorAll('[role="tab"]')].find((el) => el.textContent === 'Buscar na internet') as HTMLElement
    expect(onlineTab).not.toBeNull()
    act(() => { onlineTab.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    const importButton = [...host!.querySelectorAll('button')].find((el) => el.textContent?.includes('Importar pelo link')) as HTMLElement
    expect(importButton).not.toBeNull()
    act(() => { importButton.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(host?.textContent).toContain('Importar pelo link')
    expect(host?.querySelector('[role="dialog"]')).not.toBeNull()
  })
})
