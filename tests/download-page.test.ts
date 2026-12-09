import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import Download from '../src/screens/Download'

let root: Root | undefined
let host: HTMLDivElement | undefined

function render() {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => { root?.render(createElement(MemoryRouter, null, createElement(Download))) })
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('sem manifest')))
})

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
  vi.unstubAllGlobals()
})

describe('página de download', () => {
  test('mostra os quatro destinos e remove comandos técnicos', () => {
    render()
    const text = host?.textContent ?? ''
    for (const name of ['Windows', 'macOS', 'iPhone / iPad', 'Android']) expect(text).toContain(name)
    expect(text).not.toContain('npm run dist:win')
    expect(text).not.toContain('npm run dist:mac')
    expect(text).not.toContain('cap sync ios')
    expect(text).not.toContain('cap sync android')
    expect(text).toContain('Adicionar à Tela de Início')
    expect(host?.querySelectorAll('details').length).toBe(4)
  })

  test('mostra botão de download quando o manifesto traz um artefato', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ updatedAt: '2026-11-29', files: { windows: { url: '/downloads/MRQ-Cifras-Setup-0.1.0.exe', size: 1024 * 1024 } } }),
    }))
    render()
    await act(async () => { await Promise.resolve() })
    const link = host?.querySelector<HTMLAnchorElement>('a[download]')
    expect(link?.getAttribute('href')).toBe('/downloads/MRQ-Cifras-Setup-0.1.0.exe')
    expect(host?.textContent).toContain('Pronto para baixar 1.0 MB')
  })

  test('artefato local sem URL não vira link de download', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ files: { windows: { url: '', label: 'MRQ-Cifras-Setup-0.1.0.exe', size: 210908970, local: true } } }),
    }))
    render()
    await act(async () => { await Promise.resolve() })
    expect(host?.querySelector('a[download]')).toBeNull()
    expect(host?.textContent).toContain('Gerado neste dispositivo')
    expect(host?.textContent).toContain('201.1 MB')
  })
})
