import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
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

function song(id: string, title: string, youtubeUrl = `https://www.youtube.com/watch?v=${id}`): Song {
  return {
    id, title, artist: 'Artista', key: 'C', genre: '', type: 'normal', status: 'ready',
    timeSignature: '4/4', bpm: 120, youtubeUrl,
    content: '[Intro]\n  C G\n[Verso]\n  Am F', playCount: 0, createdAt: '', updatedAt: '',
  }
}

async function seed(songs: Song[]) {
  repo.db = emptyDb()
  repo.db.songs = songs
  repo.db.repertoires = [{
    id: 'rep-1', name: 'LAPIDADAS', description: '', eventDate: '', location: '', leader: '',
    category: '', isPublic: false, tags: [], songs: songs.map((s) => ({ songId: s.id, transpose: 0, notes: '' })),
    createdAt: '', updatedAt: '',
  }]
  await initializeRepository(repo)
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
  expect(el, `controle ${label}`).not.toBeNull()
  act(() => { el?.click() })
}

function advance(ms: number) {
  act(() => { vi.advanceTimersByTime(ms) })
}

beforeEach(async () => {
  vi.useFakeTimers()
  localStorage.clear()
  await seed([song('AAAAAAAAAAA', 'Primeira Música'), song('BBBBBBBBBBB', 'Segunda Música')])
})

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
  localStorage.clear()
  vi.useRealTimers()
})

describe('controles do carrossel de vídeos', () => {
  test('mostra player e todos os controles do Base44', () => {
    render()
    const src = host?.querySelector('iframe')?.getAttribute('src') || ''
    expect(src).toContain('youtube-nocookie.com/embed/AAAAAAAAAAA')
    expect(src).toContain('enablejsapi=1')
    for (const label of ['Pedal', 'Anterior', 'Próximo', 'Letra', 'Normal', 'Repetir', 'Automático',
      'Tom', 'Cifras', 'Metrônomo', 'Início', 'Fim', 'Criar Loop', 'Diminuir fonte', 'Aumentar fonte']) {
      expect(host?.querySelector(`[aria-label="${label}"]`), `controle ${label}`).not.toBeNull()
    }
    expect(host?.querySelector('[aria-label="Partes da música"]')).not.toBeNull()
    expect(host?.querySelector('[aria-label="Letra e Cifra"]')?.textContent).toContain('[Intro]')
  })

  test('vídeo sem ID do YouTube avisa mas mantém os controles', async () => {
    await seed([song('sem-id', 'Sem ID', 'https://example.com/video')])
    render()
    expect(host?.textContent).toContain('Vídeo sem ID do YouTube')
    expect(host?.querySelector('[aria-label="Próximo"]')).not.toBeNull()
  })

  test('marca início e fim, cria e exclui um trecho', () => {
    render()
    click('Reproduzir')
    advance(1200)
    click('Início')
    advance(2000)
    click('Fim')
    click('Criar Loop')
    expect(host?.textContent).toContain('Trecho 1')
    expect(host?.querySelector('[aria-label="Loop Trecho 1"]')?.getAttribute('aria-pressed')).toBe('true')
    click('Parar')
    expect(host?.querySelector('[aria-label="Loop Trecho 1"]')?.getAttribute('aria-pressed')).toBe('false')
    click('Excluir trecho')
    expect(host?.textContent).not.toContain('Trecho 1')
  })

  test('tocar uma parte salva o trecho atual com o nome da parte', () => {
    render()
    click('Reproduzir')
    advance(1000)
    click('Início')
    advance(1200)
    click('Fim')
    click('Selecionar parte Intro')
    expect(host?.querySelector('[aria-label="Loop Intro"]')).not.toBeNull()
    expect(localStorage.getItem('video_loops_AAAAAAAAAAA')).toContain('Intro#1')
  })

  test('alterna modo, letra, cifras, metrônomo e fonte', () => {
    render()
    click('Repetir')
    expect(host?.querySelector('[aria-label="Repetir"]')?.getAttribute('aria-pressed')).toBe('true')
    click('Automático')
    expect(host?.querySelector('[aria-label="Automático"]')?.getAttribute('aria-pressed')).toBe('true')
    expect(host?.querySelector('[aria-label="Repetir"]')?.getAttribute('aria-pressed')).toBe('false')
    click('Letra')
    expect(host?.querySelector('[aria-label="Letra e Cifra"]')).toBeNull()
    click('Letra')
    click('Diminuir fonte')
    expect(host?.querySelector('[aria-label="Letra e Cifra"]')?.getAttribute('style')).toContain('15px')
    click('Cifras')
    expect(host?.querySelector('[aria-label="Cifras"]')?.textContent).toContain('Só Letra')
    click('Metrônomo')
    expect(host?.textContent).toContain('120')
  })

  test('setas do teclado trocam o vídeo selecionado', () => {
    render()
    expect(host?.querySelector('[aria-label="Vídeo selecionado"]')?.textContent).toBe('Primeira Música')
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' })) })
    expect(host?.querySelector('[aria-label="Vídeo selecionado"]')?.textContent).toBe('Segunda Música')
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' })) })
    expect(host?.querySelector('[aria-label="Vídeo selecionado"]')?.textContent).toBe('Primeira Música')
  })

  test('botões de partes flutuam compactos à direita da cifra', () => {
    render()
    const panel = host?.querySelector('[aria-label="Partes da música"]') as HTMLElement
    expect(panel).not.toBeNull()
    expect(panel.className).toContain('fixed')
    expect(panel.className).toContain('right-0')
    expect(panel.className).toContain('flex-col')
    const intro = host?.querySelector('[aria-label="Selecionar parte Intro"]') as HTMLElement
    expect(intro.className).toContain('w-8')
    expect(intro.className).toContain('min-h-8')
    expect(intro.textContent?.trim()).toBe('INT')
  })

  test('seleciona a parte mesmo sem marcas A/B, sem acusar erro', () => {
    render()
    click('Selecionar parte Intro')
    expect(host?.querySelector('[aria-label="Selecionar parte Intro"]')?.getAttribute('aria-pressed')).toBe('true')
    expect(host?.textContent).not.toContain('Início deve ser menor que Fim')
  })

  test('botões de partes usam abreviação, nome completo no título e destaque verde', () => {
    render()
    const intro = host?.querySelector('[aria-label="Selecionar parte Intro"]') as HTMLElement
    const verse = host?.querySelector('[aria-label="Selecionar parte Verso"]') as HTMLElement
    expect(intro.title).toBe('Intro')
    expect(intro.textContent?.trim()).toBe('INT')
    expect(verse.textContent?.trim()).toBe('V1')
    click('Selecionar parte Intro')
    expect(intro.getAttribute('aria-current')).toBe('true')
    expect(intro.style.backgroundColor).toBe('rgba(0, 255, 127, 0.85)')
    expect(verse.style.backgroundColor).toBe('rgba(31, 49, 80, 0.85)')
  })

  test('ativar um trecho pelo chip seleciona a parte correspondente', () => {
    render()
    click('Reproduzir')
    advance(1000)
    click('Início')
    advance(1200)
    click('Fim')
    click('Selecionar parte Intro')
    click('Parar')
    click('Selecionar parte Verso')
    expect(host?.querySelector('[aria-label="Selecionar parte Verso"]')?.getAttribute('aria-pressed')).toBe('true')
    click('Loop Intro')
    expect(host?.querySelector('[aria-label="Selecionar parte Intro"]')?.getAttribute('aria-pressed')).toBe('true')
    expect(host?.querySelector('[aria-label="Selecionar parte Verso"]')?.getAttribute('aria-pressed')).toBe('false')
  })

  test('mostra a cifra do carrossel com a paleta padrão', async () => {
    const colored = song('AAAAAAAAAAA', 'Primeira Música')
    colored.content = '[Intro]\n  Bm  G6  D\n  Um caminho'
    await seed([colored, song('BBBBBBBBBBB', 'Segunda Música')])
    render()
    const sheet = host?.querySelector('[aria-label="Letra e Cifra"]') as HTMLElement
    const section = [...sheet.querySelectorAll('[data-sheet-line]')].find((node) => node.textContent === '[Intro]') as HTMLElement
    const chord = sheet.querySelector('[data-chord-line]') as HTMLElement
    const lyric = sheet.querySelector('[data-colored-line] span') as HTMLElement
    expect(section.style.color).toBe('rgb(74, 222, 128)')
    expect(chord.style.color).toBe('rgb(251, 146, 60)')
    expect(chord.textContent).toContain('Bm')
    expect(lyric.textContent).toBe('Um caminho')
    expect(lyric.style.color).toBe('rgb(255, 255, 255)')
  })

  test('rola a letra até a parte selecionada', () => {
    render()
    const lyrics = host?.querySelector('[aria-label="Letra e Cifra"]') as HTMLElement
    Object.defineProperty(lyrics, 'scrollHeight', { value: 1000, configurable: true })
    Object.defineProperty(lyrics, 'clientHeight', { value: 200, configurable: true })
    click('Selecionar parte Verso')
    expect(lyrics.scrollTop).toBeGreaterThan(0)
  })
})
