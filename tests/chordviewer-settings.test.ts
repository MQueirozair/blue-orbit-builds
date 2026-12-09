import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, test } from 'vitest'
import ChordViewer from '../src/components/ChordViewer'
import { saveSettings } from '../src/lib/settings'
import type { Song } from '../src/lib/types'

const song: Song = {
  id: 'cifra-1', title: 'Cifra de teste', artist: '', key: 'C', genre: '', type: 'normal',
  status: 'ready', timeSignature: '4/4', content: '[Verso]\n  C     G\n  letra', playCount: 0,
  createdAt: '', updatedAt: '',
}

let root: Root | undefined
let host: HTMLDivElement | undefined

function render(songToRender: Song = song) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => { root?.render(createElement(ChordViewer, { song: songToRender })) })
}

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
  localStorage.clear()
})

describe('cifra obey as configurações salvas', () => {
  test('usa tamanho e cor de acorde configurados', () => {
    saveSettings({ fontSize: 24, chord: '#112233', background: '#010203' })
    render()
    const sheet = host?.querySelector('.sheet-print') as HTMLElement
    expect(sheet.style.fontSize).toBe('24px')
    const chord = host?.querySelector('[data-chord-line]') as HTMLElement
    expect(chord.style.color).toBe('rgb(17, 34, 51)')
  })

  test('aplica as cores configuradas de tablatura e segunda voz nos trechos marcados', () => {
    const markedSong: Song = { ...song, content: '[Verso]\n  letra <tab> *voz*' }
    saveSettings({ tab: '#111111', secondVoice: '#222222' })
    render(markedSong)
    const spans = Array.from(host?.querySelectorAll('[data-colored-line] span') ?? []) as HTMLElement[]
    expect(spans.find((span) => span.textContent === 'tab')?.style.color).toBe('rgb(17, 17, 17)')
    expect(spans.find((span) => span.textContent === 'voz')?.style.color).toBe('rgb(34, 34, 34)')
  })

  test('mostra o menu de seções por padrão com a transparência configurada', () => {
    saveSettings({ sectionNavOpacity: 40 })
    render()
    const panel = host?.querySelector('[aria-label="Partes da música"]') as HTMLElement
    expect(panel).toBeTruthy()
    expect(panel.style.backgroundColor).toBe('rgba(43, 49, 58, 0.4)')
    const verso = panel.querySelector('[title="Verso"]') as HTMLElement
    expect(verso.textContent).toBe('V1')
    expect(verso.getAttribute('aria-current')).toBe('true')
    expect(verso.style.backgroundColor).toBe('rgba(0, 255, 127, 0.4)')
  })

  test('colore cabeçalhos de seção de verde e acordes de laranja', () => {
    render()
    const section = Array.from(host?.querySelectorAll('[data-sheet-line]') ?? [])
      .find((node) => node.textContent?.includes('[Verso]')) as HTMLElement
    const chord = host?.querySelector('[data-chord-line]') as HTMLElement
    expect(section.style.color).toBe('rgb(74, 222, 128)')
    expect(chord.style.color).toBe('rgb(251, 146, 60)')
  })

  test('esconde acordes quando a preferência está desligada', () => {
    saveSettings({ showLyricsAndChords: false })
    render()
    expect(host?.querySelector('[data-chord-line]')).toBeNull()
    expect(host?.textContent).toContain('letra')
  })
})
