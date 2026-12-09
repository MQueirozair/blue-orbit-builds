import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import Home from '../src/screens/Home'
import { emptyDb, type DB, type Repository } from '../src/lib/db'
import { initializeRepository } from '../src/lib/store'
import { clearSession, saveSession } from '../src/lib/auth'
import { syncCloud } from '../src/lib/cloud/sync'
import { isProfileComplete } from '../src/lib/profile'

vi.mock('../src/lib/cloud/sync', () => ({
  syncCloud: vi.fn().mockResolvedValue({ status: 'synced', conflicts: 0 }),
}))

class FakeRepository implements Repository {
  db: DB = emptyDb()
  async load() { return structuredClone(this.db) }
  async save(db: DB) { this.db = structuredClone(db); return true }
}

const repo = new FakeRepository()

beforeEach(async () => {
  localStorage.clear()
  sessionStorage.clear()
  clearSession()
  vi.mocked(syncCloud).mockClear()
  repo.db = emptyDb()
  repo.db.songs = []
  repo.db.user = {
    ...repo.db.user,
    name: 'Marcelo Queiroz',
    email: 'mrqstudio@gmail.com',
    phone: '',
    birthDate: '',
    photo: 'data:image/png;base64,AAAA',
    profileCompletedAt: undefined,
  }
  saveSession({
    name: 'Marcelo Queiroz', email: 'mrqstudio@gmail.com', picture: 'data:image/png;base64,AAAA',
    role: 'admin', remember: true, signedInAt: new Date().toISOString(), provider: 'google',
  })
  await initializeRepository(repo)
})

let root: Root | undefined
let host: HTMLDivElement | undefined

function render() {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => {
    root?.render(createElement(MemoryRouter, { initialEntries: ['/home'] }, createElement(Home)))
  })
}

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
})

function setValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  act(() => {
    setter.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

function button(label: string) {
  return [...(host?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
    .find((b) => b.getAttribute('aria-label') === label || b.textContent?.includes(label)) ?? null
}

describe('regra de dados pessoais na home', () => {
  test('mostra aviso enorme com a foto quando faltam dados obrigatórios', () => {
    render()
    expect(host?.textContent).toContain('Complete seus dados antes de continuar')
    expect(button('Ver minha foto e preencher meus dados')).not.toBeNull()
    expect(host?.querySelector('img[alt="Foto de perfil"]')?.getAttribute('src')).toBe('data:image/png;base64,AAAA')
    expect(isProfileComplete(repo.db.user)).toBe(false)
  })

  test('clicar no aviso abre o formulário; salvar conclui, esconde o aviso e salva online', async () => {
    render()
    act(() => { button('Ver minha foto e preencher meus dados')?.click() })
    expect(host?.querySelector('input[data-field="gate-name"]')).not.toBeNull()
    setValue(host!.querySelector<HTMLInputElement>('input[data-field="gate-name"]')!, 'Marcelo R. Queiroz')
    setValue(host!.querySelector<HTMLInputElement>('input[data-field="gate-birthDate"]')!, '1973-12-03')
    setValue(host!.querySelector<HTMLInputElement>('input[data-field="gate-phone"]')!, '(11) 98491-3250')
    await act(async () => {
      button('Salvar e concluir')?.click()
      await Promise.resolve()
    })
    expect(repo.db.user.name).toBe('Marcelo R. Queiroz')
    expect(repo.db.user.birthDate).toBe('1973-12-03')
    expect(repo.db.user.phone).toBe('(11) 98491-3250')
    expect(repo.db.user.profileCompletedAt).toBeTruthy()
    expect(isProfileComplete(repo.db.user)).toBe(true)
    expect(syncCloud).toHaveBeenCalledTimes(1)
    expect(host?.textContent).not.toContain('Complete seus dados antes de continuar')
  })

  test('salvar com campos vazios mantém o bloqueio e não marca como concluído', () => {
    render()
    act(() => { button('Ver minha foto e preencher meus dados')?.click() })
    act(() => { button('Salvar e concluir')?.click() })
    expect(repo.db.user.profileCompletedAt).toBeFalsy()
    expect(host?.querySelector('input[data-field="gate-name"]')).not.toBeNull()
    expect(host?.textContent).toContain('Preencha os campos obrigatórios')
  })

  test('depois de concluído, um novo login não mostra o aviso', async () => {
    repo.db.user = {
      ...repo.db.user, name: 'Marcelo R. Queiroz', birthDate: '1973-12-03',
      phone: '(11) 98491-3250', profileCompletedAt: new Date().toISOString(),
    }
    await initializeRepository(repo)
    render()
    expect(button('Ver minha foto e preencher meus dados')).toBeNull()
    expect(host?.textContent).not.toContain('Complete seus dados antes de continuar')
  })

  test('o diálogo rola do topo ao fim e o formulário mostra todos os campos', () => {
    render()
    const dialog = host?.querySelector<HTMLElement>('[role="dialog"]')
    expect(dialog?.className).toContain('items-start')
    expect(dialog?.querySelector('[data-gate-card]')?.className).toContain('my-auto')
    act(() => { button('Ver minha foto e preencher meus dados')?.click() })
    for (const label of ['Data de nascimento', 'Telefone / WhatsApp', 'Idioma', 'Cidade', 'Igreja', 'Instrumento', 'Ocupação', 'Experiência musical', 'Biografia']) {
      expect(host?.textContent).toContain(label)
    }
    expect(button('Salvar e concluir')).not.toBeNull()
  })
})
