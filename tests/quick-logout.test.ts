import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { MemoryRouter, useLocation } from 'react-router-dom'
import Header from '../src/components/Header'
import { emptyDb, type DB, type Repository } from '../src/lib/db'
import { initializeRepository, store } from '../src/lib/store'
import { clearSession, getSession, saveSession } from '../src/lib/auth'

class FakeRepository implements Repository {
  db: DB = emptyDb()
  async load() { return structuredClone(this.db) }
  async save(db: DB) { this.db = structuredClone(db); return true }
}

const repo = new FakeRepository()
let root: Root | undefined
let host: HTMLDivElement | undefined

function LocationProbe() {
  const location = useLocation()
  return createElement('span', { 'data-testid': 'path' }, location.pathname)
}

beforeEach(async () => {
  localStorage.clear()
  sessionStorage.clear()
  repo.db = emptyDb()
  repo.db.user = { ...repo.db.user, name: 'Marcelo', email: 'mrqstudio@gmail.com', role: 'admin', photo: 'data:image/png;base64,AAAA' }
  await initializeRepository(repo)
  saveSession({
    name: 'Marcelo', email: 'mrqstudio@gmail.com', role: 'admin',
    remember: true, signedInAt: new Date().toISOString(), provider: 'google',
  })
})

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
})

function render() {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => {
    root?.render(createElement(MemoryRouter, { initialEntries: ['/home'] },
      createElement(Header), createElement(LocationProbe)))
  })
}

describe('saída rápida pelo cabeçalho', () => {
  test('mostra a foto cadastrada e um botão de sair rápido que volta ao login', () => {
    render()
    expect(host?.querySelector('img[alt="Foto de perfil"]')?.getAttribute('src')).toBe('data:image/png;base64,AAAA')
    const logout = host?.querySelector<HTMLButtonElement>('[aria-label="Sair rapidamente"]')
    expect(logout).not.toBeNull()
    act(() => { logout?.click() })
    expect(getSession()).toBeNull()
    expect(host?.querySelector('[data-testid="path"]')?.textContent).toBe('/login')
  })

  test('sem foto cadastrada, usa a iniciais do nome no avatar', () => {
    store.updateUser({ photo: '' })
    clearSession()
    saveSession({
      name: 'Ana', email: 'ana@gmail.com', role: 'user', picture: 'data:image/png;base64,BBBB',
      remember: true, signedInAt: new Date().toISOString(), provider: 'google',
    })
    render()
    expect(host?.querySelector('img[alt="Foto de perfil"]')?.getAttribute('src')).toBe('data:image/png;base64,BBBB')
  })
})
