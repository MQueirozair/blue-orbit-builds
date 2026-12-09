import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import Login from '../src/screens/Login'
import { OWNER, clearSession, saveSession, type AuthSession } from '../src/lib/auth'

let root: Root
let host: HTMLDivElement

function render() {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => { root.render(createElement(MemoryRouter, {}, createElement(Login))) })
}

beforeEach(() => { localStorage.clear(); sessionStorage.clear() })
afterEach(() => { act(() => root.unmount()); host.remove() })

describe('tela de login', () => {
  test('mostra o Google, a caixa de lembrar login e o perfil dono', () => {
    render()
    expect(host.textContent).toContain('Continuar com o Google')
    expect(host.textContent).toContain('Manter-me conectado neste dispositivo')
    expect(host.querySelector('input[type=checkbox]')?.getAttribute('aria-label')).toBe('Manter-me conectado neste dispositivo')
    expect(host.textContent).toContain(OWNER.name)
    expect(host.textContent).toContain(OWNER.email)
    expect(host.textContent).toContain('Admin Plus')
  })

  test('sessão lembrada aparece como Admin Plus com opção de sair', () => {
    const session: AuthSession = { name: OWNER.name, email: OWNER.email, role: 'admin', remember: true, signedInAt: new Date().toISOString(), provider: 'google' }
    saveSession(session)
    render()
    expect(host.textContent).toContain('Você está conectado como')
    expect(host.textContent).toContain('Admin Plus')
    expect(host.textContent).toContain('Sair')
    act(() => clearSession())
  })
})
