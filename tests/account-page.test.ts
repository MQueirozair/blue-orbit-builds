import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { Account } from '../src/screens/Misc'
import { emptyDb, type DB, type Repository } from '../src/lib/db'
import { initializeRepository } from '../src/lib/store'
import { clearSession, saveSession } from '../src/lib/auth'
import { ageFromBirthDate } from '../src/lib/age'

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
  repo.db = emptyDb()
  repo.db.user = {
    ...repo.db.user,
    name: 'Marcelo Queiroz',
    email: 'musico@mrqcifras.local',
    phone: '(11) 98765-4321',
    birthDate: '1990-05-10',
    city: 'São Paulo',
    photo: 'data:image/png;base64,AAAA',
  }
  repo.db.songs = []
  await initializeRepository(repo)
})

let root: Root | undefined
let host: HTMLDivElement | undefined

function render() {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => {
    root?.render(createElement(MemoryRouter, { initialEntries: ['/account'] }, createElement(Account)))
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

function clickSave() {
  const button = [...(host?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
    .find((b) => b.textContent?.includes('Salvar perfil'))
  act(() => { button?.click() })
}

describe('página Minha conta', () => {
  test('mostra a foto e os dados cadastrais com telefone', () => {
    render()
    const avatar = host?.querySelector<HTMLImageElement>('img[alt="Foto de perfil"]')
    expect(avatar?.getAttribute('src')).toBe('data:image/png;base64,AAAA')
    expect(host?.textContent).toContain('Dados cadastrais')
    const phone = host?.querySelector<HTMLInputElement>('input[type="tel"]')
    expect(phone?.value).toBe('(11) 98765-4321')
  })

  test('oferece atalhos úteis para backup, transposição, importação e ajuda', () => {
    render()
    const links = [...(host?.querySelectorAll<HTMLAnchorElement>('a[href]') ?? [])]
      .map((a) => a.getAttribute('href'))
    expect(links).toEqual(expect.arrayContaining(['/offline', '/transpose', '/importer', '/chords', '/settings', '/help']))
  })

  test('mascara o telefone enquanto o usuário digita', () => {
    render()
    const phone = host?.querySelector<HTMLInputElement>('input[type="tel"]')!
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    act(() => {
      setValue.call(phone, '11987654321')
      phone.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(phone.value).toBe('(11) 98765-4321')
  })

  test('nome, data de nascimento e telefone avisam mas ainda permitem salvar', () => {
    render()
    for (const field of ['name', 'birthDate', 'phone']) {
      expect(host?.querySelector(`input[data-field="${field}"]`)?.hasAttribute('required')).toBe(true)
    }
    setValue(host!.querySelector<HTMLInputElement>('input[data-field="name"]')!, '')
    setValue(host!.querySelector<HTMLInputElement>('input[data-field="birthDate"]')!, '')
    setValue(host!.querySelector<HTMLInputElement>('input[data-field="phone"]')!, '')
    clickSave()
    expect(repo.db.user.name).toBe('')
    expect(repo.db.user.birthDate).toBe('')
    expect(repo.db.user.phone).toBe('')
    expect(host?.textContent).toContain('Recomendamos preencher nome, data de nascimento e telefone')
    expect(host?.textContent).toContain('Recomendado')
  })

  test('traz e mostra todos os dados disponíveis do Google', async () => {
    saveSession({
      name: 'Marcelo R Queiroz', email: 'mrqstudio@gmail.com', picture: 'data:image/png;base64,GGGG',
      givenName: 'Marcelo', familyName: 'Queiroz', locale: 'pt-BR', emailVerified: true,
      googleSub: '1234567890', role: 'admin', remember: true,
      signedInAt: new Date().toISOString(), provider: 'google',
    })
    repo.db.user = {
      ...repo.db.user, name: '', givenName: '', familyName: '', locale: '', googleSub: '',
      photo: '', birthDate: '1990-05-10',
    }
    await initializeRepository(repo)
    render()
    expect(host?.textContent).toContain('Dados do Google')
    expect(host?.textContent).toContain('Marcelo R Queiroz')
    expect(host?.textContent).toContain('pt-BR')
    expect(host?.textContent).toContain('E-mail verificado')
    expect(host?.textContent).toContain('1234567890')
    expect(host?.querySelector<HTMLImageElement>('img[alt="Foto de perfil"]')?.getAttribute('src')).toBe('data:image/png;base64,GGGG')
    expect(host?.querySelector<HTMLInputElement>('input[data-field="name"]')?.value).toBe('Marcelo R Queiroz')
    expect(host?.querySelector<HTMLInputElement>('input[data-field="birthDate"]')?.value).toBe('1990-05-10')
  })

  test('oferece várias opções prontas para cidade, instrumento e idioma', () => {
    render()
    const options = (field: string) =>
      [...(host?.querySelectorAll<HTMLSelectElement>(`select[data-field="${field}"] option`) ?? [])]
        .map((option) => option.value)
    expect(options('city').length).toBeGreaterThan(10)
    expect(options('city')).toContain('São Paulo')
    expect(options('city')).toContain('Rio de Janeiro')
    expect(options('instrument').length).toBeGreaterThan(10)
    expect(options('instrument')).toContain('Teclado')
    expect(options('instrument')).toContain('Violão')
    expect(options('locale').length).toBeGreaterThan(5)
    expect(options('locale')).toContain('pt-BR')
    expect(options('locale')).toContain('en')
  })

  test('permite escolher nas listas e salva a escolha', () => {
    render()
    function selectValue(field: string, value: string) {
      const select = host!.querySelector<HTMLSelectElement>(`select[data-field="${field}"]`)!
      act(() => {
        select.value = value
        select.dispatchEvent(new Event('change', { bubbles: true }))
      })
    }
    selectValue('city', 'Curitiba')
    selectValue('instrument', 'Piano')
    selectValue('locale', 'en')
    clickSave()
    expect(repo.db.user.city).toBe('Curitiba')
    expect(repo.db.user.instrument).toBe('Piano')
    expect(repo.db.user.locale).toBe('en')
  })

  test('calcula a idade automaticamente a partir da data de nascimento', () => {
    render()
    const age = () => host?.querySelector<HTMLElement>('[data-field="age"]')?.textContent
    expect(age()).toContain(`Idade: ${ageFromBirthDate('1990-05-10')} anos`)
    setValue(host!.querySelector<HTMLInputElement>('input[data-field="birthDate"]')!, '1990-12-03')
    expect(age()).toContain(`Idade: ${ageFromBirthDate('1990-12-03')} anos`)
  })
})
