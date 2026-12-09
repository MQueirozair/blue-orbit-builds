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

function song(id: string, title: string): Song {
  return {
    id, title, artist: 'Artista', key: 'C', genre: '', type: 'normal', status: 'ready',
    timeSignature: '4/4', bpm: 120, youtubeUrl: `https://www.youtube.com/watch?v=${id}`,
    content: '[Intro]\n  C G\n[Verso]\n  Am F', playCount: 0, createdAt: '', updatedAt: '',
  }
}

let root: Root | undefined
let host: HTMLDivElement | undefined

function render() {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => {
    root?.render(createElement(MemoryRouter, { initialEntries: ['/videocarousel?id=rep-1'] },
      createElement(ToastProvider, null, createElement(RepertoireVideoCarousel))))
  })
}

function click(label: string) {
  const el = host?.querySelector<HTMLElement>(`[aria-label="${label}"]`)
  expect(el, `controle ${label}`).not.toBeNull()
  act(() => { el?.click() })
}

function playerMessage(info: Record<string, unknown>) {
  act(() => { window.dispatchEvent(new MessageEvent('message', { data: { info } })) })
}

function spyPostMessage() {
  const frame = host?.querySelector('iframe')
  expect(frame).not.toBeNull()
  return vi.spyOn(frame!.contentWindow!, 'postMessage').mockImplementation(() => {})
}

function commands(spy: ReturnType<typeof vi.spyOn>) {
  return spy.mock.calls.map((call) => JSON.parse(String(call[0])) as { func: string; args: unknown[] })
}

beforeEach(async () => {
  vi.useFakeTimers()
  localStorage.clear()
  repo.db = emptyDb()
  repo.db.songs = [song('AAAAAAAAAAA', 'Primeira Música'), song('BBBBBBBBBBB', 'Segunda Música')]
  repo.db.repertoires = [{
    id: 'rep-1', name: 'LAPIDADAS', description: '', eventDate: '', location: '', leader: '',
    category: '', isPublic: false, tags: [],
    songs: repo.db.songs.map((s) => ({ songId: s.id, transpose: 0, notes: '' })),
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
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('correções da revisão do carrossel de vídeos', () => {
  test('envia play, pause e seek ao iframe e não inicia sozinho em Normal', () => {
    render()
    const frame = host?.querySelector('iframe')
    expect(frame?.getAttribute('src')).not.toContain('autoplay=1')
    const spy = vi.spyOn(frame!.contentWindow!, 'postMessage').mockImplementation(() => {})

    click('Reproduzir')
    expect(commands(spy).some((cmd) => cmd.func === 'playVideo')).toBe(true)
    click('Pausar')
    expect(commands(spy).some((cmd) => cmd.func === 'pauseVideo')).toBe(true)

    playerMessage({ currentTime: 1, duration: 3 })
    click('Início')
    playerMessage({ currentTime: 2 })
    click('Fim')
    click('Criar Loop')
    expect(commands(spy).some((cmd) => cmd.func === 'seekTo' && cmd.args[0] === 1)).toBe(true)
  })

  test('trocar de modo não apaga as marcas do usuário', () => {
    render()
    click('Automático')
    playerMessage({ currentTime: 1, duration: 10 })
    click('Início')
    playerMessage({ currentTime: 4 })
    click('Fim')
    click('Repetir')
    expect(host?.textContent).toContain('Início 0:01')
    expect(host?.textContent).toContain('Fim 0:04')
    click('Criar Loop')
    expect(host?.textContent).toContain('Trecho 1')
  })

  test('limita o fim do trecho à duração conhecida e avisa', () => {
    render()
    playerMessage({ currentTime: 1, duration: 3 })
    click('Início')
    playerMessage({ currentTime: 9 })
    click('Fim')
    click('Criar Loop')
    const loops = JSON.parse(localStorage.getItem('video_loops_AAAAAAAAAAA') || '[]') as { end: number }[]
    expect(loops[0]?.end).toBe(3)
    expect(host?.textContent).toContain('Fim limitado ao final do vídeo')
  })

  test('avisa quando início e fim são inválidos', () => {
    render()
    playerMessage({ currentTime: 2, duration: 10 })
    click('Início')
    playerMessage({ currentTime: 1 })
    click('Fim')
    click('Criar Loop')
    expect(host?.textContent).toContain('Início deve ser menor que Fim')
    expect(localStorage.getItem('video_loops_AAAAAAAAAAA')).toBeNull()
  })

  test('autoplay aguarda interação e repete o aviso até tocar', () => {
    render()
    click('Automático')
    expect(host?.querySelector('[aria-label="Clique para reproduzir"]')).not.toBeNull()
    const spy = spyPostMessage()
    click('Clique para reproduzir')
    expect(host?.querySelector('[aria-label="Clique para reproduzir"]')).toBeNull()
    expect(commands(spy).some((cmd) => cmd.func === 'playVideo')).toBe(true)
  })

  test('metrônomo produz pulsação audível', () => {
    const start = vi.fn()
    class FakeAudioContext {
      currentTime = 0
      destination = {}
      createOscillator() {
        return { frequency: { value: 0 }, connect: () => {}, start, stop: () => {} }
      }
      createGain() {
        return { gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} }, connect: () => {} }
      }
      close() { return Promise.resolve() }
    }
    vi.stubGlobal('AudioContext', FakeAudioContext)
    render()
    click('Metrônomo')
    expect(start).toHaveBeenCalled()
  })

  test('mostra a linha atual durante o loop de vídeo', () => {
    render()
    click('Reproduzir')
    playerMessage({ currentTime: 1, duration: 10 })
    click('Início')
    playerMessage({ currentTime: 4 })
    click('Fim')
    click('Criar Loop')
    expect(host?.querySelector('[aria-label="Linha atual"]')?.textContent).toContain('Linha atual / Linha')
  })

  test('no modo Automático o fim do último vídeo volta ao primeiro', () => {
    render()
    click('Automático')
    playerMessage({ currentTime: 3, duration: 3 })
    expect(host?.querySelector('[aria-label="Vídeo selecionado"]')?.textContent).toBe('Segunda Música')
    click('Automático')
    click('Automático')
    playerMessage({ currentTime: 3, duration: 3 })
    expect(host?.querySelector('[aria-label="Vídeo selecionado"]')?.textContent).toBe('Primeira Música')
  })
})
