import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, test } from 'vitest'
import Home from '../src/screens/Home'

let root: Root | undefined
let host: HTMLDivElement | undefined

function render() {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => {
    root?.render(createElement(MemoryRouter, null, createElement(Home)))
  })
}

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
  localStorage.clear()
})

describe('clone da página inicial do Base44', () => {
  test('mostra a barra de atalhos do topo', () => {
    render()
    const bar = host?.querySelector('.scrollbar-hide')
    expect(bar).not.toBeNull()
    for (const label of ['Escala', 'Ensaio Virtual', 'Agenda', 'Setlist ao Vivo', 'Músicas', 'Repertórios', 'Offline', 'Ouvir']) {
      expect(bar?.textContent, label).toContain(label)
    }
  })

  test('mostra a grade colorida de atalhos', () => {
    render()
    const grid = host?.querySelector('.grid-cols-4.sm\\:grid-cols-5')
    expect(grid).not.toBeNull()
    expect(grid?.children.length).toBe(18)
    expect(grid?.querySelector('.bg-green-600')).not.toBeNull()
    expect(grid?.querySelector('.bg-purple-600')).not.toBeNull()
    expect(grid?.textContent).toContain('Buscador de Músicas com IA')
  })

  test('mostra as seções do início', () => {
    render()
    for (const label of ['Salvar cifras no dispositivo', 'Recentes', 'Últimas visualizadas', 'Músicas recentes', 'Repertórios recentes', 'Ensaio Virtual']) {
      expect(host?.textContent, label).toContain(label)
    }
  })
})
