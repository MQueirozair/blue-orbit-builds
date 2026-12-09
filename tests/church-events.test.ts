import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import ChurchEvents from '../src/screens/ChurchEvents'
import { emptyDb, type DB, type Repository } from '../src/lib/db'
import { initializeRepository, store } from '../src/lib/store'
import { churchEventItems, eventsOnDate } from '../src/lib/churchEvents'
import type { ChurchEvent } from '../src/lib/types'

class FakeRepository implements Repository {
  db: DB = emptyDb()
  async load() { return structuredClone(this.db) }
  async save(db: DB) { this.db = structuredClone(db); return true }
}

const repo = new FakeRepository()

function event(id: string, title: string, date: string, category: ChurchEvent['category']): ChurchEvent {
  return {
    id, title, date, startTime: '10:00', endTime: '11:00', location: 'Sala principal',
    category, description: '', confirmedEmails: [], createdAt: '2026-01-01T00:00:00.000Z',
  }
}

let host: HTMLDivElement
let root: Root

function render(initialMonth = '2026-12') {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => {
    root.render(createElement(MemoryRouter, { initialEntries: ['/events'] },
      createElement(ChurchEvents, { initialMonth })))
  })
}

function set(el: HTMLElement | null, value: string) {
  if (!el) throw new Error('campo não encontrado')
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

function button(label: string) {
  return [...document.querySelectorAll('[aria-label]')].find((el) => el.getAttribute('aria-label') === label) as HTMLElement | undefined
}

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn()
  localStorage.clear()
  sessionStorage.clear()
  repo.db = emptyDb()
  repo.db.churchEvents = [event('ev-1', 'Culto de Domingo', '2026-12-06', 'culto')]
  repo.db.groups = [{
    id: 'g1', name: 'Coral', status: 'active', members: 4, description: '', ownerEmail: 'owner@teste.com',
    memberEmails: ['owner@teste.com'], joinPolicy: 'request', invites: [], requests: [],
    events: [{
      id: 'gev-1', title: 'Ensaio do Coral', date: '2026-12-06', time: '19:00', location: 'Sala 2',
      invitedEmails: ['owner@teste.com'], confirmedEmails: [], createdAt: '2026-01-01T00:00:00.000Z',
    }],
  }]
  await initializeRepository(repo)
})

afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
})

describe('área de eventos da igreja', () => {
  test('junta eventos da igreja e ensaios dos grupos no calendário', () => {
    const items = churchEventItems(repo.db)
    expect(items.map((i) => i.title)).toEqual(['Culto de Domingo', 'Ensaio do Coral'])
    expect(eventsOnDate(items, '2026-12-06').map((i) => i.source)).toEqual(['church', 'group'])
    render()
    expect(host.textContent).toContain('Calendário de eventos')
    expect(host.textContent).toContain('Culto de Domingo')
    expect(host.textContent).toContain('Ensaio do Coral')
    expect(button('Mês anterior')).not.toBeUndefined()
    expect(button('Próximo mês')).not.toBeUndefined()
  })

  test('criar evento persiste o resultado na base local', () => {
    render()
    act(() => { button('Criar evento')?.click() })
    const dialog = host.querySelector('[role="dialog"]')
    expect(dialog).not.toBeNull()
    set(host.querySelector<HTMLInputElement>('[aria-label="Título do evento"]'), 'Retiro de Jovens')
    set(host.querySelector<HTMLInputElement>('[aria-label="Data do evento"]'), '2026-12-20')
    set(host.querySelector<HTMLInputElement>('[aria-label="Hora do evento"]'), '08:00')
    set(host.querySelector<HTMLInputElement>('[aria-label="Local do evento"]'), 'Sítio da igreja')
    act(() => { button('Salvar evento')?.click() })
    expect(repo.db.churchEvents.length).toBe(2)
    const created = repo.db.churchEvents.find((e) => e.title === 'Retiro de Jovens')
    expect(created?.date).toBe('2026-12-20')
  })

  test('confirmar presença e cancelar evento atualizam o registro', () => {
    const created = store.addChurchEvent(event('ev-2', 'Batismo', '2026-12-21', 'batismo'))
    expect(created?.id).toBe('ev-2')
    store.toggleChurchEventRsvp('ev-2', 'mrqstudio@gmail.com')
    const saved = () => repo.db.churchEvents.find((e) => e.id === 'ev-2')!
    expect(saved().confirmedEmails).toContain('mrqstudio@gmail.com')
    store.cancelChurchEvent('ev-2', 'Reagendado')
    expect(saved().canceled).toBe(true)
    expect(saved().cancellationReason).toBe('Reagendado')
    expect(churchEventItems(repo.db).find((i) => i.id === 'ev-2')?.canceled).toBe(true)
  })
})
