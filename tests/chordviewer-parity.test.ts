import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, test, vi } from 'vitest'
import ChordViewer from '../src/components/ChordViewer'
import type { Song } from '../src/lib/types'

const song: Song = {
  id: 'cifra-paridade', title: 'Cifra paridade', artist: 'Banda', key: 'C', genre: '', type: 'normal',
  status: 'ready', timeSignature: '4/4', bpm: 120,
  content: '[Intro]\n  C     G\n  {VERMELHO} (AMARELO) <AZUL> *NEGRITO*\n[Verso]\n  Am    F\n  letra do verso',
  playCount: 0, createdAt: '', updatedAt: '',
}

let root: Root | undefined
let host: HTMLDivElement | undefined

function render(mode?: 'reading' | 'performance') {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => { root?.render(createElement(ChordViewer, { song, mode })) })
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

describe('paridade do visualizador de cifras', () => {
  test('toolbar traz todos os controles do SongViewer', () => {
    render()
    for (const label of [
      'Baixar cifra', 'Reiniciar visualização', 'Tela cheia', 'Pedal',
      'Iniciar auto-scroll', 'Grade de seções', 'Exportar cifra', 'Loop de trecho', 'Acordes usados',
    ]) expect(button(label), label).not.toBeNull()
  })

  test('coloração aparece sem os delimitadores da marcação', () => {
    render()
    const sheet = host?.querySelector('.chord-sheet') as HTMLElement
    expect(sheet.textContent).toContain('VERMELHO')
    expect(sheet.textContent).toContain('AMARELO')
    expect(sheet.textContent).not.toContain('{VERMELHO}')
    const red = [...sheet.querySelectorAll('span')].find((span) => span.textContent === 'VERMELHO') as HTMLElement
    expect(red.style.color).toBe('rgb(248, 113, 113)')
  })

  test('grade de seções navega e marca a ativa', () => {
    render()
    expect(host?.querySelector('[aria-label="Esconder partes da música"]')).not.toBeNull()
    click('Esconder partes da música')
    expect(host?.querySelector('[aria-label="Esconder partes da música"]')).toBeNull()
    click('Grade de seções')
    const menu = '[aria-label="Partes da música"] '
    expect(host?.querySelector(`${menu}[title="Intro"]`)?.textContent).toBe('INT')
    expect(host?.querySelector(`${menu}[title="Verso"]`)?.textContent).toBe('V1')
    expect(host?.querySelector(`${menu}[aria-current="true"]`)?.textContent).toBe('INT')
    const verso = host!.querySelector(`${menu}[title="Verso"]`) as HTMLButtonElement
    act(() => { verso.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(host?.querySelector(`${menu}[aria-current="true"]`)?.textContent).toBe('V1')
  })

  test('painel de acordes usados pode ser aberto', () => {
    render()
    click('Acordes usados')
    expect(host?.textContent).toContain('Acordes usados na música')
    expect(host?.textContent).toContain('Am')
  })

  test('painel de loop de trecho pode ser aberto', () => {
    render()
    click('Loop de trecho')
    expect(host?.querySelector('[aria-label="Início do loop"]')).not.toBeNull()
    expect(host?.querySelector('[aria-label="Fim do loop"]')).not.toBeNull()
    expect(host?.querySelector('[aria-label="Velocidade do loop"]')).not.toBeNull()
  })

  test('loop mostra a linha atual durante a reprodução', () => {
    render()
    click('Loop de trecho')
    click('Reproduzir loop')
    expect(host?.textContent).toContain('Linha atual / Linha 1')
  })

  test('exportação abre o modal de impressão', () => {
    render()
    click('Exportar cifra')
    expect(host?.textContent).toContain('Imprimir / Salvar como PDF')
    expect(host?.textContent).toContain('Baixar PDF (escuro)')
  })

  test('modo performance destaca a seção atual', () => {
    render('performance')
    expect(host?.querySelector('[data-active-section]')?.textContent).toContain('Intro')
  })

  test('apresentação mostra só ícones nos controles, com dica no hover', () => {
    render('performance')
    for (const label of [
      'Mostrar ou ocultar acordes', 'Mostrar campo harmônico', 'Mostrar ou ocultar campo da cifra',
      'Loop de trecho', 'Acordes usados', 'Loop', 'Metrônomo', 'Imprimir cifra',
    ]) {
      const el = button(label)
      expect(el.querySelector('svg'), `ícone de ${label}`).not.toBeNull()
      expect(el.textContent?.trim(), `sem texto em ${label}`).toBe('')
      expect(el.getAttribute('title'), `dica de ${label}`).toBeTruthy()
    }
    expect(host?.textContent).not.toContain('Capo')
    expect(host?.textContent).not.toContain('PDF')
  })

  test('auto-scroll liga e desliga pelo toolbar', () => {
    render('performance')
    click('Iniciar auto-scroll')
    expect(button('Parar auto-scroll')).not.toBeNull()
    click('Parar auto-scroll')
    expect(button('Iniciar auto-scroll')).not.toBeNull()
  })

  test('pedal liga e desliga pelo toolbar', async () => {
    render()
    expect(button('Pedal').getAttribute('aria-pressed')).toBe('false')
    await act(async () => { button('Pedal').dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(button('Pedal').getAttribute('aria-pressed')).toBe('true')
    await act(async () => { button('Pedal').dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(button('Pedal').getAttribute('aria-pressed')).toBe('false')
  })

  test('menu flutuante seleciona a parte sem barra inferior', () => {
    render()
    expect(host?.querySelector('[aria-label="Partes da cifra"]')).toBeNull()
    const menu = host?.querySelector('[aria-label="Partes da música"]') as HTMLElement
    expect(menu).not.toBeNull()
    const intro = menu.querySelector('[title="Intro"]') as HTMLElement
    const verso = menu.querySelector('[title="Verso"]') as HTMLElement
    expect(intro.getAttribute('aria-current')).toBe('true')
    expect(verso.getAttribute('aria-current')).toBeNull()
    act(() => { verso.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(menu.querySelector('[aria-current="true"]')?.getAttribute('title')).toBe('Verso')
    expect(verso.getAttribute('aria-current')).toBe('true')
    expect(intro.getAttribute('aria-current')).toBeNull()
  })

  test('clicar em uma parte rola a cifra até ela', () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    render('reading')
    const menu = host?.querySelector('[aria-label="Partes da música"]') as HTMLElement
    const verso = menu.querySelector('[title="Verso"]') as HTMLElement
    act(() => { verso.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(scrollTo).toHaveBeenCalled()
  })

  test('impressão não inclui controles de partes', () => {
    render()
    click('Exportar cifra')
    const modal = [...document.querySelectorAll('[role="dialog"]')].pop() as HTMLElement
    expect(modal.querySelector('[aria-label="Partes da cifra"]')).toBeNull()
    expect(modal.querySelector('[aria-label="Partes da música"]')).toBeNull()
  })
})
