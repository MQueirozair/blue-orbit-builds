import { act, createElement, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, test, vi } from 'vitest'
import SongToolbar from '../src/components/SongToolbar'
import SectionNavGrid from '../src/components/SectionNavGrid'
import SongLoopPanel from '../src/components/SongLoopPanel'
import SongPrintExport from '../src/components/SongPrintExport'

let root: Root | undefined
let host: HTMLDivElement | undefined

function mount(element: ReactElement) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => { root?.render(element) })
}

function click(label: string) {
  const button = host?.querySelector<HTMLElement>(`[aria-label="${label}"]`)
  expect(button, `botão ${label}`).not.toBeNull()
  act(() => { button?.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
}

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
  vi.restoreAllMocks()
})

describe('controles do SongViewer', () => {
  test('toolbar expõe download, reset, tela cheia, pedal, auto-scroll, grade e exportação', () => {
    mount(createElement(SongToolbar, {
      keyLabel: 'Gm', tempoLabel: '130 · 4/4', fontSize: 18,
      onDownload: vi.fn(), onReset: vi.fn(), onFullscreen: vi.fn(),
      onPedal: vi.fn(), onAutoScroll: vi.fn(), onSectionGrid: vi.fn(),
    }))
    for (const label of [
      'Baixar cifra', 'Reiniciar visualização', 'Tela cheia', 'Pedal',
      'Iniciar auto-scroll', 'Grade de seções', 'Exportar cifra',
    ]) {
      expect(host?.querySelector(`[aria-label="${label}"]`), label).not.toBeNull()
    }
  })

  test('menu de partes usa abreviações e mantém o nome completo no título', () => {
    mount(createElement(SectionNavGrid, {
      sections: [
        { name: 'Intro', line: 0 }, { name: 'Refrão', line: 2 },
        { name: 'Verso', line: 4 }, { name: 'Verso', line: 8 }, { name: 'Final', line: 12 },
      ],
      activeSection: 'Verso', opacity: 85,
    }))
    const label = (title: string) => host?.querySelector(`[title="${title}"]`) as HTMLElement
    expect(label('Intro').textContent).toBe('INT')
    expect(label('Refrão').textContent).toBe('REF1')
    expect(label('Verso').textContent).toBe('V1')
    expect(label('Final').textContent).toBe('FIN')
  })

  test('menu de partes marca a seção ativa em verde na coluna da direita', () => {
    const hide = vi.fn()
    mount(createElement(SectionNavGrid, {
      sections: [{ name: 'Intro', line: 0 }, { name: 'Verso', line: 3 }],
      activeSection: 'Verso', onHide: hide, opacity: 85,
    }))
    const panel = host?.querySelector('[aria-label="Partes da música"]') as HTMLElement
    expect(panel.className).toContain('flex-col')
    const intro = host?.querySelector('[title="Intro"]') as HTMLElement
    const verse = host?.querySelector('[title="Verso"]') as HTMLElement
    expect(verse.getAttribute('aria-current')).toBe('true')
    expect(verse.style.backgroundColor).toBe('rgba(0, 255, 127, 0.85)')
    expect(verse.style.color).toBe('rgb(0, 0, 0)')
    expect(verse.style.borderColor).toBe('rgb(255, 255, 255)')
    expect(intro.style.backgroundColor).toBe('rgba(31, 111, 168, 0.85)')
    expect(intro.style.color).toBe('rgb(255, 255, 255)')
    expect(intro.style.borderColor).toBe('rgba(255, 255, 255, 0.15)')
    click('Esconder partes da música')
    expect(hide).toHaveBeenCalledTimes(1)
  })

  test('menu flutuante aplica a transparência configurada', () => {
    mount(createElement(SectionNavGrid, {
      sections: [{ name: 'Intro', line: 0 }, { name: 'Verso', line: 3 }],
      activeSection: 'Verso', opacity: 40,
    }))
    const intro = host?.querySelector('[title="Intro"]') as HTMLElement
    expect(intro.style.backgroundColor).toBe('rgba(31, 111, 168, 0.4)')
  })

  test('painel de loop mostra início, fim e velocidade', () => {
    mount(createElement(SongLoopPanel, {
      sections: ['Intro', 'Verso'], start: 0, end: 6, speed: 3,
      onStartChange: vi.fn(), onEndChange: vi.fn(), onSpeedChange: vi.fn(),
      onPlay: vi.fn(), onStop: vi.fn(),
    }))
    expect(host?.textContent).toContain('Loop de trecho')
    expect(host?.querySelector('[aria-label="Início do loop"]')).not.toBeNull()
    expect(host?.querySelector('[aria-label="Fim do loop"]')).not.toBeNull()
    expect(host?.querySelector('[aria-label="Velocidade do loop"]')).not.toBeNull()
  })

  test('exportação abre modal com impressão e PDF escuro', () => {
    mount(createElement(SongPrintExport, {
      title: 'Música teste', artist: 'Banda', keyLabel: 'Gm',
      content: '[Verso]\n C G\n letra',
    }))
    click('Exportar cifra')
    expect(host?.textContent).toContain('Imprimir / Salvar como PDF')
    expect(host?.textContent).toContain('Baixar PDF (escuro)')
  })
})
