import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import Home from '../src/screens/Home'
import { emptyDb, type DB, type Repository } from '../src/lib/db'
import { initializeRepository, store } from '../src/lib/store'
import { saveSession } from '../src/lib/auth'
import { canceledGroupEvents } from '../src/lib/groupAccess'

class FakeRepository implements Repository {
  db: DB = emptyDb()
  async load() { return structuredClone(this.db) }
  async save(db: DB) { this.db = structuredClone(db); return true }
}

const repo = new FakeRepository()
let host: HTMLDivElement
let root: Root

const baseEvent = {
  id: 'ev-1', title: 'Ensaio de sábado', date: '2026-12-05', time: '19:00',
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
    venues: [], announcements: [], checklist: [], sharedSongIds: [],
  }]
  repo.db.songs = [{
    id: 's1', title: 'Caminho de Luz', artist: '', key: 'C', genre: '', type: 'normal', status: 'ready',
    timeSignature: '4/4', bpm: 120, youtubeUrl: '', content: 'C G', playCount: 0,
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
  }]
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

describe('ferramentas do grupo', () => {
  test('nova ferramenta escolhe pelo menos duas opções de instrumento, voz e coral', () => {
    expect(store.setEventRoles('g1', 'ev-1', ['Instrumentos'])).toBe(false)
    expect(store.setEventRoles('g1', 'ev-1', ['Instrumentos', 'Voz', 'Coral'])).toBe(true)
    expect(repo.db.groups[0].events?.[0].roles).toEqual(['Instrumentos', 'Voz', 'Coral'])
  })

  test('ensaio cancelado aparece no alerta da home só para membros', () => {
    expect(canceledGroupEvents(repo.db, 'owner@teste.com')).toHaveLength(0)
    store.cancelGroupEvent('g1', 'ev-1', 'Sala ocupada')
    expect(canceledGroupEvents(repo.db, 'owner@teste.com')[0].title).toBe('Ensaio de sábado')
    expect(canceledGroupEvents(repo.db, 'fora@teste.com')).toHaveLength(0)
    act(() => { root.render(createElement(MemoryRouter, { initialEntries: ['/home'] }, createElement(Home))) })
    expect(host?.textContent).toContain('Ensaio cancelado')
    expect(host?.textContent).toContain('Ensaio de sábado')
    expect(host?.textContent).toContain('Sala ocupada')
  })

  test('localistas, avisos, checklist e repertório compartilhado persistem no grupo', () => {
    store.addVenue('g1', 'Sala principal')
    store.addAnnouncement('g1', 'Levar o teclado')
    store.toggleChecklistItem('g1', 'Teclado')
    store.toggleSharedSong('g1', 's1')
    const group = repo.db.groups[0]
    expect(group.venues).toContain('Sala principal')
    expect(group.announcements?.[0].text).toBe('Levar o teclado')
    expect(group.checklist).toEqual([{ label: 'Teclado', done: true }])
    expect(group.sharedSongIds).toContain('s1')
  })
})
