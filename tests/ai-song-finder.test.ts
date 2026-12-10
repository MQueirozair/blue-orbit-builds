import { act, createElement, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { AISongFinder } from '../src/screens/Misc'
import { emptyDb, type DB, type Repository } from '../src/lib/db'
import { initializeRepository } from '../src/lib/store'
import type { PreparedChord } from '../src/lib/importLink'

const sourceUrl = 'https://www.cifraclub.com.br/artista/musica'
const youtubeUrl = 'https://www.youtube.com/watch?v=abcdefghijk'
const prepared: PreparedChord = {
  texto: '[Intro]\nA D\nLetra da música para a prévia',
  formato: {
    titulo: 'Música de teste',
    artista: 'Artista',
    tom: 'A',
    capo: 0,
    youtube: youtubeUrl,
    videos: [{ url: youtubeUrl, origin: 'Página da cifra' }],
    removidas: 0,
  },
}
let preparedForImport = prepared

vi.mock('../src/lib/aiSearch', () => ({
  refineQueryWithAI: vi.fn(async (query: string) => ({ query, used: false })),
  searchOnline: vi.fn(async () => [{
    url: sourceUrl,
    title: 'Música de teste — Artista',
    snippet: 'Cifra encontrada',
    site: 'cifraclub.com.br',
  }]),
  importOnlineResult: vi.fn(async () => ({ url: sourceUrl, prepared: preparedForImport })),
}))

class FakeRepository implements Repository {
  db: DB = emptyDb()
  async load() { return structuredClone(this.db) }
  async save(db: DB) { this.db = structuredClone(db); return true }
}

const repo = new FakeRepository()
let root: Root | undefined
let host: HTMLDivElement | undefined

function mount(element: ReactElement) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => { root?.render(element) })
}

async function openPreview() {
  const onlineTab = [...host!.querySelectorAll('[role="tab"]')].find((el) => el.textContent === 'Buscar na internet') as HTMLElement
  act(() => { onlineTab.click() })
  const input = host!.querySelector('[aria-label="Buscar na internet"]') as HTMLInputElement
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(input, 'Música de teste')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await act(async () => { await Promise.resolve() })
  const search = host!.querySelector('button.btn-primary') as HTMLElement
  await act(async () => { search.click(); await Promise.resolve(); await Promise.resolve() })
  expect(host?.textContent).toContain('Escolher esta cifra')
  const result = [...host!.querySelectorAll('button')].find((el) => el.textContent?.includes('Escolher esta cifra')) as HTMLElement
  await act(async () => { result.click() })
}

beforeEach(async () => {
  repo.db = emptyDb()
  preparedForImport = prepared
  localStorage.clear()
  await initializeRepository(repo)
})

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
  localStorage.clear()
})

describe('prévia do Buscador de Músicas', () => {
  test('mostra vídeo, link original e link da fonte', async () => {
    mount(createElement(MemoryRouter, null, createElement(AISongFinder)))
    await openPreview()
    expect(host?.textContent).toContain('Ver página de origem')
    expect(host?.textContent).toContain('Abrir vídeo')
    expect(host?.querySelector('iframe')?.getAttribute('src')).toBe('https://www.youtube.com/embed/abcdefghijk')
    expect(host?.querySelector(`a[href="${youtubeUrl}"]`)).not.toBeNull()
    expect(host?.querySelector(`a[href="${sourceUrl}"]`)).not.toBeNull()
  })

  test('mantém a cifra e informa quando não há vídeo', async () => {
    preparedForImport = {
      ...prepared,
      formato: { ...prepared.formato, youtube: '', videos: [] },
    }
    mount(createElement(MemoryRouter, null, createElement(AISongFinder)))
    await openPreview()
    expect(host?.querySelector('iframe')).toBeNull()
    expect(host?.textContent).toContain('Nenhum vídeo do YouTube foi encontrado')
    expect(host?.textContent).toContain('Ver página de origem')
    expect(host?.textContent).toContain('Letra da música para a prévia')
  })
})
