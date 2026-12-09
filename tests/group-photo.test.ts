import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { Groups } from '../src/screens/Misc'
import { emptyDb, type DB, type Repository } from '../src/lib/db'
import { initializeRepository, store } from '../src/lib/store'
import { clearSession, saveSession, OWNER } from '../src/lib/auth'

class FakeRepository implements Repository {
  db: DB = emptyDb()
  async load() { return structuredClone(this.db) }
  async save(db: DB) { this.db = structuredClone(db); return true }
}

const repo = new FakeRepository()
let host: HTMLDivElement
let root: Root

beforeEach(async () => {
  clearSession()
  saveSession({ name: OWNER.name, email: OWNER.email, role: 'admin', remember: true, signedInAt: '', provider: 'local' })
  repo.db = emptyDb()
  repo.db.user = { ...repo.db.user, name: 'Marcelo', email: 'musico@mrqcifras.local' }
  await initializeRepository(repo)
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

describe('imagem de identidade do grupo', () => {
  test('aceita imagem ao criar e permite editar depois', () => {
    let id = ''
    act(() => {
      const group = store.addGroup({
        name: 'Coral', members: 5, status: 'active', description: '',
        photo: 'data:image/png;base64,AAAA',
      })
      id = group?.id ?? ''
      store.updateGroup(id, { photo: 'data:image/png;base64,BBBB' })
    })
    expect(id).not.toBe('')
    expect(repo.db.groups[0]?.photo).toBe('data:image/png;base64,BBBB')
  })

  test('mostra o campo de imagem na criação e a imagem do grupo', () => {
    act(() => {
      store.addGroup({
        name: 'Coral', members: 5, status: 'active', description: '',
        photo: 'data:image/png;base64,AAAA',
      })
    })
    act(() => {
      root.render(createElement(MemoryRouter, null, createElement(Groups)))
    })
    expect(host.querySelector('[aria-label="Imagem de identidade do grupo"]')).not.toBeNull()
    expect(host.querySelector('img[alt="Imagem do grupo"]')?.getAttribute('src')).toBe('data:image/png;base64,AAAA')
    expect(host.querySelector('[aria-label="Editar imagem do grupo"]')).not.toBeNull()
  })
})
