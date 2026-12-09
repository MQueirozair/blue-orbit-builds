import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import Admin from '../src/screens/Admin'
import { saveSession } from '../src/lib/auth'
import { emptyDb, type DB, type Repository } from '../src/lib/db'
import { initializeRepository } from '../src/lib/store'

class FakeRepository implements Repository {
  db: DB = emptyDb()
  async load() { return structuredClone(this.db) }
  async save(db: DB) { this.db = structuredClone(db); return true }
}

const repo = new FakeRepository()
let host: HTMLDivElement
let root: Root

beforeEach(async () => {
  localStorage.clear()
  sessionStorage.clear()
  repo.db = emptyDb()
  await initializeRepository(repo)
  saveSession({
    name: 'Marcelo', email: 'mrqstudio@gmail.com', role: 'admin', remember: true,
    signedInAt: new Date().toISOString(), provider: 'google',
  })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

describe('matriz de privilégios', () => {
  test('destaca a linha quando o mouse passa por cima', () => {
    act(() => {
      root.render(createElement(MemoryRouter, null, createElement(Admin)))
    })
    const tab = [...host.querySelectorAll('button')].find((b) => (b.textContent || '').includes('Permissões'))
    act(() => { tab?.click() })
    const rows = host.querySelectorAll('[data-permission-row]')
    expect(rows.length).toBeGreaterThan(0)
    expect(rows[0].className).toContain('hover:bg-accent/10')
  })
})
