import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, test, vi } from 'vitest'
import SheetSectionControls from '../src/components/SheetSectionControls'

let root: Root | undefined
let host: HTMLDivElement | undefined

function mount(props: Parameters<typeof SheetSectionControls>[0]) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => { root?.render(createElement(SheetSectionControls, props)) })
}

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
})

describe('controle compartilhado de partes', () => {
  test('renderiza apenas o menu flutuante, sem barra inferior', () => {
    const onSelect = vi.fn()
    mount({ sections: [{ name: 'Intro', line: 0 }, { name: 'Verso', line: 3 }], activeSection: 'Verso', onSelect, opacity: 40 })
    expect(host?.querySelector('[aria-label="Partes da cifra"]')).toBeNull()
    const menu = host?.querySelector('[aria-label="Partes da música"]') as HTMLElement
    expect(menu).not.toBeNull()
    expect(menu.querySelector('[title="Verso"]')?.getAttribute('aria-current')).toBe('true')
    act(() => { menu.querySelector('[title="Verso"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(onSelect).toHaveBeenCalledWith({ name: 'Verso', line: 3 })
  })

  test('showFloating=false não renderiza nenhum controle de partes', () => {
    mount({ sections: [{ name: 'Intro', line: 0 }], showFloating: false })
    expect(host?.querySelector('[aria-label="Partes da música"]')).toBeNull()
    expect(host?.querySelector('[aria-label="Partes da cifra"]')).toBeNull()
  })

  test('sem seções não renderiza nenhum controle', () => {
    mount({ sections: [] })
    expect(host?.querySelector('[aria-label="Partes da música"]')).toBeNull()
    expect(host?.querySelector('[aria-label="Partes da cifra"]')).toBeNull()
  })
})
