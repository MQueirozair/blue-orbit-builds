import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import SongViewer from '../src/screens/SongViewer'
import Home from '../src/screens/Home'
import { emptyDb, type DB, type Repository } from '../src/lib/db'
import { initializeRepository } from '../src/lib/store'
import { DEFAULT_SETTINGS, saveSettings } from '../src/lib/settings'
import { applyGlobalSettings } from '../src/lib/applyGlobalSettings'
import type { Song } from '../src/lib/types'

class FakeRepository implements Repository {
  db: DB = emptyDb()
  async load() { return structuredClone(this.db) }
  async save(db: DB) { this.db = structuredClone(db); return true }
}

const repo = new FakeRepository()

const song: Song = {
  id: 's1', title: 'Primeira', artist: 'Artista', key: 'C', genre: '', type: 'normal', status: 'ready',
  timeSignature: '4/4', bpm: 120, youtubeUrl: '',
  content: '[Intro]\nC G\n[Verso]\nAm F\n[Refrão]\nC G', playCount: 0, createdAt: '', updatedAt: '',
}

let root: Root | undefined
let host: HTMLDivElement | undefined

beforeEach(async () => {
  localStorage.clear()
  Element.prototype.scrollIntoView = vi.fn()
  repo.db = emptyDb()
  repo.db.songs = [song]
  await initializeRepository(repo)
})

afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
})

function render(path = '/song?id=s1', view = SongViewer) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => {
    root?.render(createElement(MemoryRouter, { initialEntries: [path] }, createElement(view)))
  })
}

describe('configurações respeitadas', () => {
  test('o palco usa fonte, espaçamento, maiúsculas e cores das configurações', () => {
    saveSettings({
      ...DEFAULT_SETTINGS,
      fontSize: 26,
      fontFamily: 'mono',
      lineSpacing: 'relaxed',
      showUppercase: true,
      chord: '#ff0000',
      background: '#123456',
      text: '#eeeeee',
    })
    render()
    const sheet = host?.querySelector<HTMLElement>('.stage-sheet')
    expect(sheet?.style.fontSize).toBe('26px')
    expect(sheet?.style.fontFamily).toContain('monospace')
    expect(sheet?.style.lineHeight).toBe('1.9')
    expect(sheet?.style.backgroundColor).toBe('rgb(18, 52, 86)')
    const chords = [...(host?.querySelectorAll<HTMLElement>('[data-chord-line]') ?? [])]
      .map((line) => line.textContent?.trim())
    expect(chords).toEqual(['C G', 'AM F', 'C G'])
    expect(host?.querySelector<HTMLElement>('[data-chord-line]')?.style.color).toBe('rgb(255, 0, 0)')
  })

  test('mudar a fonte nas configurações atualiza o palco já aberto', () => {
    saveSettings({ ...DEFAULT_SETTINGS, fontSize: 16 })
    render()
    expect(host?.querySelector<HTMLElement>('.stage-sheet')?.style.fontSize).toBe('16px')
    act(() => { saveSettings({ ...DEFAULT_SETTINGS, fontSize: 24 }) })
    expect(host?.querySelector<HTMLElement>('.stage-sheet')?.style.fontSize).toBe('24px')
  })

  test('tema, destaque e acessibilidade são aplicados ao documento', () => {
    applyGlobalSettings({
      ...DEFAULT_SETTINGS,
      theme: 'light',
      accentColor: 'green',
      highContrast: true,
      largeButtons: true,
      reducedMotion: true,
    })
    const html = document.documentElement
    expect(html.dataset.theme).toBe('light')
    expect(html.style.getPropertyValue('--color-accent')).toBeTruthy()
    expect(html.classList.contains('high-contrast')).toBe(true)
    expect(html.classList.contains('large-buttons')).toBe(true)
    expect(html.classList.contains('reduced-motion')).toBe(true)
  })

  test('a home esconde recentes quando a opção está desligada', async () => {
    repo.db.user = {
      ...repo.db.user, name: 'Marcelo', birthDate: '1980-01-01', phone: '(11) 99999-9999',
      profileCompletedAt: new Date().toISOString(),
    }
    await initializeRepository(repo)
    saveSettings({ ...DEFAULT_SETTINGS, showRecentlyViewed: false })
    render('/home', Home)
    expect(host?.textContent).not.toContain('Recentes')
  })
})
