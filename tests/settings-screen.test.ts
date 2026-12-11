import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, test } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import Settings from '../src/screens/Settings'
import { ToastProvider } from '../src/components/ui'

let root: Root | undefined
let host: HTMLDivElement | undefined

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
  localStorage.clear()
})

describe('tela de configurações', () => {
  test('mostra as oito áreas e as ações de dados', () => {
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    act(() => {
      root?.render(createElement(MemoryRouter, null, createElement(ToastProvider, null, createElement(Settings))))
    })
    const text = host.textContent || ''
    for (const label of ['Aparência', 'Visualização', 'Recursos', 'Música', 'Rolagem automática', 'Offline', 'Avançado', 'Palco & Pedal']) {
      expect(text).toContain(label)
    }
    for (const action of ['Exportar', 'Importar', 'Restaurar', 'Salvar']) {
      expect(text).toContain(action)
    }
  })
})
