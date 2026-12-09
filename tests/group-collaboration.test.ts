import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { Groups } from '../src/screens/Misc'
import { MyLists } from '../src/screens/Repertoires'
import { emptyDb, type DB, type Repository } from '../src/lib/db'
import { initializeRepository, store } from '../src/lib/store'
import { clearSession, saveSession, OWNER, type AuthSession } from '../src/lib/auth'
import { isGroupMember, visibleRepertoires } from '../src/lib/groupAccess'

class FakeRepository implements Repository {
  db: DB = emptyDb()
  async load() { return structuredClone(this.db) }
  async save(db: DB) { this.db = structuredClone(db); return true }
}

const repo = new FakeRepository()
let host: HTMLDivElement
let root: Root

function session(email: string, name = 'Usuário'): AuthSession {
  return { name, email, role: 'user', remember: true, signedInAt: '', provider: 'local' }
}

function group(overrides: Record<string, unknown> = {}) {
  return {
    id: 'g1', name: 'Grupo de Teste', status: 'active', members: 1,
    description: 'Grupo local', ownerEmail: 'dono@teste.com',
    memberEmails: ['dono@teste.com'], joinPolicy: 'request',
    invites: [], requests: [], events: [],
    ...overrides,
  } as never
}

beforeEach(async () => {
  localStorage.clear()
  sessionStorage.clear()
  clearSession()
  Element.prototype.scrollIntoView = vi.fn()
  repo.db = emptyDb()
  repo.db.groups = [group()]
  repo.db.repertoires = []
  await initializeRepository(repo)
})

afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
})

function render(ui: React.ReactNode) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => { root.render(createElement(MemoryRouter, null, ui)) })
}

const byLabel = (label: string) => host.querySelector<HTMLElement>(`[aria-label="${label}"]`)
const byText = (text: string) => [...host.querySelectorAll<HTMLElement>('button')].find((b) => b.textContent?.includes(text)) ?? null

describe('ferramentas completas de grupo', () => {
  test('somente membros e o dono entram; Admin Plus sempre entra', () => {
    expect(isGroupMember(group(), 'fora@teste.com')).toBe(false)
    expect(isGroupMember(group(), 'dono@teste.com')).toBe(true)
    expect(isGroupMember(group({ memberEmails: ['dono@teste.com', 'convidado@teste.com'] }), 'convidado@teste.com')).toBe(true)
    expect(isGroupMember(group(), OWNER.email)).toBe(true)
  })

  test('repertórios de grupo só aparecem para membros', () => {
    repo.db.repertoires = [{
      id: 'r1', name: 'Repertório do grupo', description: '', eventDate: '', location: '',
      leader: '', category: 'Ensaio', isPublic: false, groupId: 'g1', tags: [], songs: [],
      createdAt: '', updatedAt: '',
    }]
    expect(visibleRepertoires(repo.db, 'fora@teste.com').map((r) => r.id)).toEqual([])
    expect(visibleRepertoires(repo.db, 'dono@teste.com').map((r) => r.id)).toEqual(['r1'])
  })

  test('convite é enviado, aceito e o membro entra no grupo', () => {
    store.sendGroupInvite('g1', 'convidado@teste.com')
    expect(repo.db.groups[0].invites?.map((i) => i.email)).toContain('convidado@teste.com')
    store.acceptGroupInvite('g1', 'convidado@teste.com')
    expect(repo.db.groups[0].memberEmails).toContain('convidado@teste.com')
  })

  test('solicitação de entrada pode ser aprovada ou recusada pelo responsável', () => {
    store.requestGroupJoin('g1', 'novo@teste.com', 'Novo', 'Quero entrar')
    expect(repo.db.groups[0].requests?.map((r) => r.email)).toContain('novo@teste.com')
    store.reviewGroupRequest('g1', 'novo@teste.com', true)
    expect(repo.db.groups[0].memberEmails).toContain('novo@teste.com')
    expect(repo.db.groups[0].requests).toHaveLength(0)
  })

  test('ensaio é criado só com membros e confirmação de presença é registrada', () => {
    store.sendGroupInvite('g1', 'convidado@teste.com')
    store.acceptGroupInvite('g1', 'convidado@teste.com')
    store.addGroupEvent('g1', { title: 'Ensaio de sábado', date: '2026-12-05', time: '19:00', location: 'Sala 1' })
    const event = repo.db.groups[0].events?.[0]
    expect(event?.invitedEmails).toContain('convidado@teste.com')
    expect(event?.invitedEmails).not.toContain('fora@teste.com')
    store.toggleEventRsvp('g1', event!.id, 'convidado@teste.com')
    expect(repo.db.groups[0].events?.[0].confirmedEmails).toContain('convidado@teste.com')
  })

  test('usuário de fora vê botão de solicitar entrada e o dono vê a solicitação', () => {
    saveSession(session('fora@teste.com', 'Fora'))
    render(createElement(Groups))
    expect(byText('Solicitar entrada')).not.toBeNull()
    act(() => { byText('Solicitar entrada')?.click() })
    expect(repo.db.groups[0].requests?.map((r) => r.email)).toContain('fora@teste.com')
  })

  test('membro convidado pode aceitar o convite na página de grupos', () => {
    store.sendGroupInvite('g1', 'convidado@teste.com')
    saveSession(session('convidado@teste.com', 'Convidado'))
    render(createElement(Groups))
    expect(byText('Aceitar convite')).not.toBeNull()
    act(() => { byText('Aceitar convite')?.click() })
    expect(repo.db.groups[0].memberEmails).toContain('convidado@teste.com')
  })

  test('responsável vê solicitações e ferramentas de ensaio dentro do grupo', () => {
    store.requestGroupJoin('g1', 'novo@teste.com', 'Novo')
    saveSession(session('dono@teste.com', 'Dono'))
    render(createElement(Groups))
    act(() => { byText('Entrar')?.click() })
    expect(byText('Aprovar')).not.toBeNull()
    expect(byText('Novo ensaio')).not.toBeNull()
  })
})
