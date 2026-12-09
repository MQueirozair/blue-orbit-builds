import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, test, vi } from 'vitest'
import ChordViewer from '../src/components/ChordViewer'
import type { Song } from '../src/lib/types'

const song: Song = {
  id: 'clone-viewer', title: 'Caminho de Luz', artist: 'Banda', key: 'C', genre: '', type: 'normal',
  status: 'ready', timeSignature: '4/4', bpm: 120,
  content: '[Intro]\n  C     G\n  linha da intro\n[Verso 1]\n  Am    F\n  letra do verso\n[Refrão]\n  C G\n  refrão',
  playCount: 0, createdAt: '', updatedAt: '',
}

let root: Root | undefined
let host: HTMLDivElement | undefined

function render(onModeChange = vi.fn()) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => { root?.render(createElement(ChordViewer, { song, layout: 'clone', onModeChange })) })
  return onModeChange
}

function button(label: string): HTMLElement {
  const found = host?.querySelector<HTMLElement>(`[aria-label="${label}"]`)
  expect(found, `botão ${label}`).not.toBeNull()
  return found!
}

function click(label: string) {
  act(() => { button(label).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
}

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('clone da tela SongViewer', () => {
  test('mostra cabeçalho fixo, barra de auto-scroll, badges e botões de modo', () => {
    render()
    expect(host?.querySelector('[aria-label="Cabeçalho da cifra"]')).not.toBeNull()
    expect(host?.querySelector('[aria-label="Barra de auto-scroll"]')).not.toBeNull()
    expect(host?.textContent).toContain('Caminho de Luz')
    expect(host?.textContent).toContain('Tom C')
    expect(host?.textContent).toContain('120 BPM')
    expect(button('Modo Leitura')).not.toBeNull()
    expect(button('Modo Performance')).not.toBeNull()
  })

  test('selecionar parte destaca a parte sem esconder o restante da cifra', () => {
    render()
    const sheet = () => host?.querySelector('[aria-label="Cifra de Caminho de Luz"]') as HTMLElement
    expect(sheet().textContent).toContain('Intro')
    click('Selecionar parte Verso 1')
    expect(sheet().textContent).toContain('Intro')
    expect(sheet().textContent).toContain('Verso 1')
    expect(sheet().textContent).toContain('Refrão')
    expect(sheet().querySelector('[data-active-section="true"]')?.textContent).toContain('Verso 1')
  })

  test('botão flutuante troca o modo', () => {
    const onModeChange = render()
    click('Modo Performance')
    expect(onModeChange).toHaveBeenCalledWith('performance')
  })

  test('esconde controles repetidos e usa o painel de cifra do clone', () => {
    render()
    expect(host?.querySelector('[aria-label="Seções da cifra"]')).toBeNull()
    expect(host?.textContent).not.toContain('Use ← →')
    const sheet = host?.querySelector('[aria-label="Cifra de Caminho de Luz"]') as HTMLElement
    expect(sheet.className).toContain('bg-zinc-900/50')
    expect(sheet.className).not.toContain('card')
  })
})
