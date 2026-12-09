import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import Home from '../src/screens/Home'
import { emptyDb, type DB, type Repository } from '../src/lib/db'
import { initializeRepository, store } from '../src/lib/store'
import { saveSession } from '../src/lib/auth'
import { attendanceStats, confirmedGroupEvents, eventPlan } from '../src/lib/groupAccess'

class FakeRepository implements Repository {
  db: DB = emptyDb()
  async load() { return structuredClone(this.db) }
  async save(db: DB) { this.db = structuredClone(db); return true }
}

const repo = new FakeRepository()
let host: HTMLDivElement
let root: Root

const tomorrow = new Date()
tomorrow.setDate(tomorrow.getDate() + 1)
const eventDate = tomorrow.toISOString().slice(0, 10)

const baseEvent = {
  id: 'ev-1', title: 'Ensaio de sábado', date: eventDate, time: '19:00',
  location: 'Sala principal', invitedEmails: ['owner@teste.com'], confirmedEmails: ['owner@teste.com'],
  createdAt: '2026-11-29T00:00:00.000Z', roles: ['Instrumentos', 'Voz', 'Coral'], rsvpRoles: {},
}

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn()
  localStorage.clear()
  sessionStorage.clear()
  repo.db = emptyDb()
  repo.db.user = {
    ...repo.db.user, name: 'Marcelo', birthDate: '1973-12-03', phone: '(11) 98491-3250',
    profileCompletedAt: '2026-01-01T00:00:00.000Z',
  }
  repo.db.groups = [{
    id: 'g1', name: 'Coral Teste', status: 'active', members: 1, description: '',
    ownerEmail: 'owner@teste.com', memberEmails: ['owner@teste.com'], joinPolicy: 'request',
    invites: [], requests: [], events: [{ ...baseEvent }],
    venues: ['Sala principal'], announcements: [], checklist: [], sharedSongIds: [],
  }]
  repo.db.repertoires = [{
    id: 'r1', name: 'Repertório de dezembro', description: '', groupId: 'g1', songs: [],
    createdAt: '', updatedAt: '',
  }] as DB['repertoires']
  saveSession({
    name: 'Marcelo', email: 'owner@teste.com', role: 'admin', remember: true,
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

describe('plano do dia e confirmação na home', () => {
  test('repertório do dia fica no ensaio e aparece no plano do membro', () => {
    expect(eventPlan(repo.db, 'owner@teste.com')[0].repertoireName).toBeUndefined()
    store.setEventRepertoire('g1', 'ev-1', 'r1')
    expect(repo.db.groups[0].events?.[0].repertoireId).toBe('r1')
    expect(eventPlan(repo.db, 'owner@teste.com')[0].repertoireName).toBe('Repertório de dezembro')
    expect(eventPlan(repo.db, 'fora@teste.com')).toHaveLength(0)
  })

  test('home mostra a confirmação do membro com título, data e função', () => {
    expect(confirmedGroupEvents(repo.db, 'owner@teste.com')).toHaveLength(1)
    expect(confirmedGroupEvents(repo.db, 'fora@teste.com')).toHaveLength(0)
    store.toggleEventRole('g1', 'ev-1', 'owner@teste.com', 'Voz')
    act(() => { root.render(createElement(MemoryRouter, { initialEntries: ['/home'] }, createElement(Home))) })
    expect(host.textContent).toContain('Presença confirmada')
    expect(host.textContent).toContain('Ensaio de sábado')
    expect(host.textContent).toContain('Voz')
  })
})

describe('dez novas ferramentas de grupo', () => {
  test('check-in, recorrência, conclusão e rodízio de funções persistem', () => {
    store.checkInEvent('g1', 'ev-1', 'owner@teste.com')
    expect(repo.db.groups[0].events?.[0].checkedInEmails).toContain('owner@teste.com')
    store.setEventRecurrence('g1', 'ev-1', 'weekly')
    expect(repo.db.groups[0].events?.[0].recurrence).toBe('weekly')
    store.completeEvent('g1', 'ev-1')
    expect(repo.db.groups[0].events?.[0].completed).toBe(true)
    expect(store.rotateEventRoles('g1', 'ev-1')).toBe(true)
    expect(repo.db.groups[0].events?.[0].rsvpRoles?.['owner@teste.com']).toContain('Instrumentos')
  })

  test('aviso fixado, links, metas, ata e tarefa com responsável persistem', () => {
    store.addAnnouncement('g1', 'Levar o teclado')
    const announcementId = repo.db.groups[0].announcements?.[0].id || ''
    store.pinAnnouncement('g1', announcementId)
    expect(repo.db.groups[0].announcements?.[0].pinned).toBe(true)
    store.addGroupLink('g1', 'Partitura', 'https://example.com/partitura')
    expect(repo.db.groups[0].links?.[0].title).toBe('Partitura')
    store.addGroupGoal('g1', '12 ensaios no mês', 12)
    store.incrementGroupGoal('g1', repo.db.groups[0].goals?.[0].id || '')
    expect(repo.db.groups[0].goals?.[0].progress).toBe(1)
    store.addGroupNote('g1', 'Ata de ensaio', 'Revisar o refrão')
    expect(repo.db.groups[0].notes?.[0].title).toBe('Ata de ensaio')
    store.toggleChecklistItem('g1', 'Teclado')
    store.assignChecklistItem('g1', 'Teclado', 'owner@teste.com', '2026-12-05')
    expect(repo.db.groups[0].checklist?.[0]).toMatchObject({ label: 'Teclado', assignee: 'owner@teste.com', done: true })
  })

  test('estatística de presença resume confirmados, check-in e meta', () => {
    store.checkInEvent('g1', 'ev-1', 'owner@teste.com')
    store.addGroupGoal('g1', '12 ensaios', 12)
    const stats = attendanceStats(repo.db.groups[0])
    expect(stats).toMatchObject({ confirmed: 1, checkedIn: 1, goal: '12 ensaios', goalProgress: 0 })
  })
})
