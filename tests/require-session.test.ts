import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import RequireSession from '../src/components/RequireSession'
import { clearSession, saveSession, type AuthSession } from '../src/lib/auth'

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  clearSession()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

function render(path: string) {
  act(() => root.render(createElement(MemoryRouter, { initialEntries: [path] },
    createElement(Routes, null,
      createElement(Route, { path: '/login', element: createElement('div', null, 'Tela de login') }),
      createElement(Route, { path: '/home', element: createElement(RequireSession, null, createElement('div', null, 'Home privado')) }),
    ),
  )))
}

const signedIn: AuthSession = {
  name: 'Marcelo R Queiroz', email: 'mrqstudio@gmail.com', role: 'admin', remember: true,
  signedInAt: new Date().toISOString(), provider: 'google', picture: 'data:image/png;base64,GGGG',
}

describe('exigência de login', () => {
  test('sem sessão, abre a tela de login em vez da home', () => {
    render('/home')
    expect(host.textContent).toContain('Tela de login')
    expect(host.textContent).not.toContain('Home privado')
  })

  test('com sessão, abre a página normalmente', () => {
    saveSession(signedIn)
    render('/home')
    expect(host.textContent).toContain('Home privado')
  })
})
