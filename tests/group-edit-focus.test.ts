import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { Groups } from '../src/screens/Misc'
import { emptyDb, type DB, type Repository } from '../src/lib/db'
import { initializeRepository } from '../src/lib/store'
import { saveSession } from '../src/lib/auth'

class FakeRepository implements Repository {
  db: DB = emptyDb()
  async load() { return structuredClone(this.db) }
  async save(db: DB) { this.db = structuredClone(db); return true }
}

const repo = new FakeRepository()
let host: HTMLDivElement
let root: Root

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn()
  localStorage.clear()
  sessionStorage.clear()
  repo.db = emptyDb()
  repo.db.groups = [{
    id: 'g1', name: 'Equipe A', status: 'active', members: 1, description: 'Antiga',
    ownerEmail: 'owner@teste.com', memberEmails: ['owner@teste.com'], joinPolicy: 'request',
    invites: [], requests: [], events: [],
  }]
  saveSession({
    name: 'Dono', email: 'owner@teste.com', role: 'admin', remember: true,
    signedInAt: '2026-01-01T00:00:00.000Z', provider: 'local',
  })
  await initializeRepository(repo)
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

describe('edição do grupo', () => {
  test('digitar em outro campo não rouba o foco para o nome', () => {
    act(() => { root.render(createElement(MemoryRouter, {}, createElement(Groups))) })
    const buttons = [...host.querySelectorAll('button')]
    const edit = buttons.find((b) => b.textContent?.includes('Editar grupo'))
    act(() => { edit?.click() })

    const dialog = host.querySelector('[role="dialog"]') as HTMLElement
    expect(dialog).not.toBeNull()
    const inputs = [...dialog.querySelectorAll('input')].filter((i) => i.type !== 'file')
    expect(inputs.length).toBeGreaterThanOrEqual(3)
    const description = inputs[1]

    act(() => {
      description.focus()
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(description, 'Nova descrição')
      description.dispatchEvent(new Event('input', { bubbles: true }))
    })

    expect(document.activeElement).toBe(description)
    expect(repo.db.groups[0].description).toBe('Nova descrição')
  })
})
