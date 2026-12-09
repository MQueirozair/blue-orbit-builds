import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import Home from '../src/screens/Home'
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
  Element.prototype.scrollIntoView = vi.fn()
  repo.db = emptyDb()
  repo.db.user = {
    ...repo.db.user,
    name: 'Teste',
    birthDate: '1990-01-01',
    phone: '(11) 99999-9999',
    profileCompletedAt: '2026-01-01T00:00:00.000Z',
  }
  await initializeRepository(repo)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => {
    root.render(createElement(MemoryRouter, { initialEntries: ['/home'] }, createElement(Home)))
  })
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

function row() {
  const el = host.querySelector<HTMLElement>('[data-quick-access]')
  expect(el, 'faixa de atalhos').not.toBeNull()
  return el!
}

function metrics(el: HTMLElement, scrollWidth: number, clientWidth: number) {
  Object.defineProperty(el, 'scrollWidth', { configurable: true, value: scrollWidth })
  Object.defineProperty(el, 'clientWidth', { configurable: true, value: clientWidth })
}

function wheel(el: HTMLElement, deltaY: number) {
  const event = typeof WheelEvent === 'function'
    ? new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY })
    : Object.assign(new Event('wheel', { bubbles: true, cancelable: true }), { deltaY })
  el.dispatchEvent(event)
  return event
}

describe('rolagem da faixa Acesso rápido com o mouse', () => {
  test('a roda do mouse move os atalhos quando há conteúdo escondido', () => {
    const el = row()
    metrics(el, 1000, 400)
    el.scrollLeft = 0

    const event = wheel(el, 120)

    expect(el.scrollLeft).toBe(120)
    expect(event.defaultPrevented).toBe(true)
  })

  test('no fim da faixa a roda não segura o scroll da página', () => {
    const el = row()!
    metrics(el, 1000, 400)
    el.scrollLeft = 600

    const event = wheel(el, 120)

    expect(el.scrollLeft).toBe(600)
    expect(event.defaultPrevented).toBe(false)
  })

  test('as setas movem a faixa com cliques do mouse', () => {
    const el = row()!
    metrics(el, 1000, 400)
    el.scrollLeft = 0

    act(() => { host.querySelector<HTMLElement>('[aria-label="Rolar atalhos para a direita"]')?.click() })
    expect(el.scrollLeft).toBe(260)

    act(() => { host.querySelector<HTMLElement>('[aria-label="Rolar atalhos para a esquerda"]')?.click() })
    expect(el.scrollLeft).toBe(0)
  })
})
