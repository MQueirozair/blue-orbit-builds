import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { LiveSetlist } from '../src/screens/Repertoires'
import { emptyDb, type DB, type Repository } from '../src/lib/db'
import { initializeRepository } from '../src/lib/store'
import { DEFAULT_SETTINGS, saveSettings } from '../src/lib/settings'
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
    content: '[Intro]\nC G\n[Verso]\nAm F\n[Refrão]\nC G', playCount: 0, createdAt: '', updatedAt: '',
  }
}

beforeEach(async () => {
  localStorage.clear()
  saveSettings({ ...DEFAULT_SETTINGS, fontSize: 18 })
  Element.prototype.scrollIntoView = vi.fn()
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

function button(label: string): HTMLElement | null {
  return host?.querySelector<HTMLElement>(`[aria-label="${label}"]`) ?? null
}

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
  localStorage.clear()
})

describe('palco do PresentationMode', () => {
  test('renderiza barra fixa, título, artista, badges e painel da cifra', () => {
    render()
    expect(host?.querySelector('.min-h-screen.bg-\\[\\#0B0E14\\]'), 'raiz do palco').not.toBeNull()
    expect(host?.querySelector('[aria-label="Barra de ferramentas da apresentação"]'), 'barra fixa').not.toBeNull()
    expect(host?.querySelector('h1')?.textContent).toBe('Primeira')
    expect(host?.textContent).toContain('Artista')
    expect(host?.textContent).toContain('Tom: C')
    expect(host?.textContent).toContain('BPM: 120 · 4/4')
    const sheet = host?.querySelector('.stage-sheet')
    expect(sheet, 'painel da cifra').not.toBeNull()
    expect(sheet?.parentElement?.className).toContain('bg-zinc-900/50')
    expect(sheet?.parentElement?.className).toContain('min-h-[500px]')
  })

  test('trilha de partes destaca a parte clicada e rola até ela', () => {
    render()
    const pill = host?.querySelector<HTMLElement>('[aria-label="Ir para parte Verso"]')
    expect(pill, 'pill da parte Verso').not.toBeNull()
    expect(pill?.title).toBe('Verso')
    act(() => { pill?.click() })
    const active = host?.querySelector('[data-active-section="true"]')
    expect(active?.textContent).toContain('Verso')
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
  })

  test('controle de fonte flutuante aumenta o tamanho da cifra', () => {
    render()
    expect(host?.textContent).toContain('18px')
    const increase = button('Aumentar fonte')
    act(() => { increase?.click() })
    expect(host?.textContent).toContain('20px')
    expect((host?.querySelector('.stage-sheet') as HTMLElement)?.style.fontSize).toBe('20px')
  })

  test('mostra painéis de acordes, campo e loop pelos botões', () => {
    render()
    act(() => { host?.querySelector<HTMLElement>('button[data-panel="chords"]')?.click() })
    expect(host?.textContent).toContain('Acordes Utilizados na Música')
    act(() => { host?.querySelector<HTMLElement>('button[data-panel="field"]')?.click() })
    expect(host?.textContent).toContain('Campo Harmônico de C')
    act(() => { host?.querySelector<HTMLElement>('button[data-panel="loop"]')?.click() })
    expect(host?.textContent).toContain('Loop de Trecho')
  })

  test('abre a gaveta Setlist rápido e troca de música', () => {
    render()
    act(() => { button('Setlist rápido')?.click() })
    expect(host?.textContent).toContain('Segunda')
    act(() => { host?.querySelector<HTMLElement>('[aria-label="Ir para música Segunda"]')?.click() })
    expect(host?.querySelector('h1')?.textContent).toBe('Segunda')
  })

  test('ícone de tom abre o painel com seletor e reset', () => {
    render()
    act(() => { button('Ajustar tom')?.click() })
    expect(host?.textContent).toContain('Normal')
    expect(host?.querySelector('[aria-label="Tom da música"]')).not.toBeNull()
  })

  test('mostra a trilha de partes com botão de esconder e reabre pela barra', () => {
    render()
    expect(button('Esconder partes da música')).not.toBeNull()
    expect(host?.textContent).toContain('REF1')
    act(() => { button('Esconder partes da música')?.click() })
    expect(button('Esconder partes da música')).toBeNull()
    act(() => { button('Mostrar ou ocultar partes da música')?.click() })
    expect(button('Esconder partes da música')).not.toBeNull()
  })

  test('selecionar uma parte destaca a parte inteira, não só o título', () => {
    render()
    const pill = host?.querySelector<HTMLElement>('[aria-label="Ir para parte Verso"]')
    act(() => { pill?.click() })
    const active = [...(host?.querySelectorAll<HTMLElement>('[data-active-part="true"]') ?? [])]
    expect(active.map((line) => line.textContent?.trim())).toEqual(['[Verso]', 'Am F'])
    expect(host?.querySelectorAll('[data-active-part="true"]').length).toBeGreaterThan(1)
  })

  test('depois de esconder, um botão flutuante reabre as partes', () => {
    render()
    act(() => { button('Esconder partes da música')?.click() })
    const reopen = button('Mostrar partes da música')
    expect(reopen).not.toBeNull()
    act(() => { reopen?.click() })
    expect(button('Esconder partes da música')).not.toBeNull()
  })

  test('painel colado na borda tem olho para esconder e o dock reabre as partes', () => {
    render()
    const panel = host?.querySelector<HTMLElement>('[data-parts-panel]')
    expect(panel).not.toBeNull()
    expect(panel?.className).toContain('right-0')
    expect(panel?.className).toContain('w-[60px]')
    expect(panel?.className).toContain('px-1.5')
    expect(panel?.textContent).not.toContain('Partes')
    const intro = host?.querySelector<HTMLElement>('[aria-label="Ir para parte Intro"]')
    expect(intro?.style.backgroundColor).toContain('16, 120, 84')
    expect(button('Alternar painel de partes')).toBeNull()
    const eye = button('Esconder partes pelo olho')
    expect(eye).not.toBeNull()
    act(() => { eye?.click() })
    expect(button('Esconder partes da música')).toBeNull()
    act(() => { button('Mostrar ou ocultar partes da música')?.click() })
    expect(button('Esconder partes da música')).not.toBeNull()
  })

  test('ícone # alterna a cifra entre acordes e graus e o cronômetro foi removido', () => {
    render()
    const chordLines = () => [...(host?.querySelectorAll<HTMLElement>('[data-chord-line]') ?? [])]
      .map((line) => (line.textContent ?? '').replace(/\s+/g, ' ').trim())
    expect(host?.querySelector('[title^="Cronômetro"]')).toBeNull()
    expect(host?.textContent).not.toContain('00:00')
    expect(chordLines()).toEqual(['C G', 'Am F', 'C G'])
    act(() => { button('Graus harmônicos')?.click() })
    expect(chordLines()).toEqual(['I V', 'vi IV', 'I V'])
    act(() => { button('Graus harmônicos')?.click() })
    expect(chordLines()).toEqual(['C G', 'Am F', 'C G'])
  })
})
