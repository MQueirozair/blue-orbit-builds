import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import RepertoireVideoCarousel from '../src/screens/RepertoireVideoCarousel'
import { ToastProvider } from '../src/components/ui'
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
    timeSignature: '4/4', bpm: 120, youtubeUrl: `https://www.youtube.com/watch?v=${id}`,
    content: '[Intro]\n  C G\n[Verso]\n  Am F', playCount: 0, createdAt: '', updatedAt: '',
  }
}

let root: Root | undefined
let host: HTMLDivElement | undefined

function render(entry = '/videocarousel?id=rep-1') {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => {
    root?.render(createElement(MemoryRouter, { initialEntries: [entry] },
      createElement(ToastProvider, null, createElement(RepertoireVideoCarousel))))
  })
}

function click(label: string) {
  const el = host?.querySelector<HTMLElement>(`[aria-label="${label}"]`)
  expect(el, `botão ${label}`).not.toBeNull()
  act(() => { el?.click() })
}

beforeEach(async () => {
  localStorage.clear()
  repo.db = emptyDb()
  repo.db.songs = [song('AAAAAAAAAAA', 'Primeira Música'), song('BBBBBBBBBBB', 'Segunda Música')]
  repo.db.repertoires = [{
    id: 'rep-1', name: 'LAPIDADAS', description: '', eventDate: '', location: '', leader: '',
    category: '', isPublic: false, tags: [], songs: repo.db.songs.map((s) => ({ songId: s.id, transpose: 0, notes: '' })),
    createdAt: '', updatedAt: '',
  }]
  await initializeRepository(repo)
})

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
  localStorage.clear()
})

describe('carrossel de vídeos do repertório', () => {
  test('mostra apenas músicas com vídeo e a contagem', () => {
    render()
    expect(host?.textContent).toContain('Carrossel de Vídeos • 2 vídeo(s)')
    expect(host?.querySelector('[aria-label="Selecionar vídeo de Primeira Música"]')).not.toBeNull()
    expect(host?.querySelector('[aria-label="Selecionar vídeo de Segunda Música"]')).not.toBeNull()
  })

  test('seleciona vídeo pelo card e navega com Anterior e Próximo', () => {
    render()
    expect(host?.querySelector('[aria-label="Vídeo selecionado"]')?.textContent).toBe('Primeira Música')
    click('Próximo')
    expect(host?.querySelector('[aria-label="Vídeo selecionado"]')?.textContent).toBe('Segunda Música')
    click('Próximo')
    expect(host?.querySelector('[aria-label="Vídeo selecionado"]')?.textContent).toBe('Primeira Música')
    click('Anterior')
    expect(host?.querySelector('[aria-label="Vídeo selecionado"]')?.textContent).toBe('Segunda Música')
    const card = host?.querySelector<HTMLElement>('[aria-label="Selecionar vídeo de Primeira Música"]')
    act(() => { card?.click() })
    expect(host?.querySelector('[aria-label="Vídeo selecionado"]')?.textContent).toBe('Primeira Música')
  })

  test('mostra a miniatura do vídeo no card e permite clicar nela', () => {
    render()
    const card = host?.querySelector<HTMLElement>('[aria-label="Selecionar vídeo de Primeira Música"]')
    const image = card?.querySelector<HTMLImageElement>('img')
    expect(image, 'miniatura do primeiro vídeo').not.toBeNull()
    expect(image?.getAttribute('src')).toBe('https://i.ytimg.com/vi/AAAAAAAAAAA/hqdefault.jpg')
    expect(image?.getAttribute('alt')).toBe('Miniatura de Primeira Música')
    act(() => { image?.click() })
    expect(host?.querySelector('[aria-label="Vídeo selecionado"]')?.textContent).toBe('Primeira Música')
    expect(host?.querySelector<HTMLElement>('[aria-label="Selecionar vídeo de Segunda Música"] img')?.getAttribute('src'))
      .toBe('https://i.ytimg.com/vi/BBBBBBBBBBB/hqdefault.jpg')
  })

  test('sem conexão a miniatura falha e o nome do vídeo continua no card', () => {
    render()
    const card = host?.querySelector<HTMLElement>('[aria-label="Selecionar vídeo de Primeira Música"]')
    const image = card?.querySelector<HTMLImageElement>('img')
    expect(image, 'miniatura antes da falha').not.toBeNull()
    act(() => { image?.dispatchEvent(new Event('error')) })
    expect(card?.querySelector('img')).toBeNull()
    expect(card?.textContent).toContain('Primeira Música')
  })

  test('mostra o tom sobre a miniatura e mantém o card clicável', () => {
    render()
    const card = host?.querySelector('[aria-label="Selecionar vídeo de Primeira Música"]')
    const thumbnail = card?.querySelector('[data-thumbnail]')
    expect(thumbnail, 'wrapper da miniatura').not.toBeNull()
    expect(thumbnail?.querySelector('img')).not.toBeNull()
    const key = thumbnail?.querySelector('.chip')
    expect(key?.textContent).toBe('C')
    expect(key?.className).toContain('absolute')
    expect(key?.className).toContain('bottom-1')
    expect(key?.className).not.toContain('top-1')
    expect(card?.textContent).not.toContain('\nC\n')
    act(() => { thumbnail?.querySelector('img')?.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(host?.querySelector('[aria-label="Pausar"]')).not.toBeNull()
  })

  test('clicar na miniatura de outro vídeo troca o selecionado e dá play', () => {
    render()
    const image = host?.querySelector<HTMLImageElement>('[aria-label="Selecionar vídeo de Segunda Música"] img')
    expect(image, 'miniatura da segunda música').not.toBeNull()
    act(() => { image?.click() })
    expect(host?.querySelector('[aria-label="Vídeo selecionado"]')?.textContent).toBe('Segunda Música')
    expect(host?.querySelector('[aria-label="Pausar"]')).not.toBeNull()
  })

  test('clicar na miniatura do vídeo já selecionado dá play outra vez', () => {
    render()
    const image = host?.querySelector<HTMLImageElement>('[aria-label="Selecionar vídeo de Primeira Música"] img')
    expect(image, 'miniatura da primeira música').not.toBeNull()
    act(() => { image?.click() })
    expect(host?.querySelector('[aria-label="Pausar"]')).not.toBeNull()
    click('Pausar')
    expect(host?.querySelector('[aria-label="Reproduzir"]')).not.toBeNull()
    act(() => { image!.click() })
    expect(host?.querySelector('[aria-label="Pausar"]')).not.toBeNull()
  })

  test('repertório inexistente mostra estado vazio', () => {
    render('/videocarousel?id=nao-existe')
    expect(host?.textContent).toContain('Repertório não encontrado')
  })
})
