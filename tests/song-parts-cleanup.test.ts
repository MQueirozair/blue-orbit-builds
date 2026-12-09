import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import SheetSectionControls from '../src/components/SheetSectionControls'
import ChordViewer from '../src/components/ChordViewer'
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

function song(): Song {
  return {
    id: 's1', title: 'Teste', artist: 'Artista', key: 'C', genre: '', type: 'normal', status: 'ready',
    timeSignature: '4/4', bpm: 100, youtubeUrl: '',
    content: '[Intro]\nC G\n\n[Verso]\nAm F\nLetra do verso',
    playCount: 0, createdAt: '', updatedAt: '',
  }
}

beforeEach(() => { Element.prototype.scrollIntoView = vi.fn() })

afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
})

function render(node: React.ReactNode) {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => { root.render(node) })
}

describe('limpeza dos controles de partes', () => {
  test('não mostra a barra de partes fixa no rodapé em nenhum lugar', () => {
    render(createElement(SheetSectionControls, {
      sections: [{ name: 'Intro', line: 0 }, { name: 'Verso', line: 3 }],
    }))
    expect(host?.querySelector('[aria-label="Partes da cifra"]')).toBeNull()
  })

  test('a seleção destaca a parte inteira, não só o título', async () => {
    repo.db = emptyDb()
    await initializeRepository(repo)
    render(createElement(ChordViewer, { song: song() }))
    const active = host?.querySelectorAll('[data-active-part="true"]') ?? []
    expect(active.length).toBeGreaterThan(1)
    expect([...active].some((el) => el.getAttribute('data-chord-line') !== null)).toBe(true)
  })

  test('ao selecionar uma parte a página rola até o título dela', async () => {
    repo.db = emptyDb()
    await initializeRepository(repo)
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    render(createElement(ChordViewer, { song: song() }))
    expect(scrollTo).toHaveBeenCalled()
    const call = scrollTo.mock.calls[scrollTo.mock.calls.length - 1]
    const arg = call?.[0] as number | ScrollToOptions | undefined
    const top = typeof arg === 'number' ? arg : (arg as ScrollToOptions | undefined)?.top ?? 0
    expect(top).toBeGreaterThanOrEqual(0)
    scrollTo.mockRestore()
  })

  test('o botão Leitura do modo clone aparece com texto visível', async () => {
    repo.db = emptyDb()
    await initializeRepository(repo)
    render(createElement(ChordViewer, { song: song(), layout: 'clone' }))
    const button = [...(host?.querySelectorAll('button') ?? [])]
      .find((b) => b.getAttribute('aria-label') === 'Modo Leitura')
    expect(button?.textContent?.trim()).toBe('Leitura')
    expect(button?.className).not.toContain('!text-[#00FF7F]')
    expect(button?.className).toContain('!text-black')
  })
})
