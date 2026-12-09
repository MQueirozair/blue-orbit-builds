import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import Home from '../src/screens/Home'
import { emptyDb, type DB, type Repository } from '../src/lib/db'
import { initializeRepository } from '../src/lib/store'
import { clearSession, saveSession } from '../src/lib/auth'
import { upcomingBirthday } from '../src/lib/birthday'
import { ageFromBirthDate } from '../src/lib/age'
import type { UserProfile } from '../src/lib/types'

function isoDay(offsetDays: number): string {
  const date = new Date()
  date.setDate(date.getDate() + offsetDays)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
// Datas relativas ao dia de hoje: o destaque só aparece dentro da janela de 10 dias.
const soonMonthDay = isoDay(2).slice(5)
const farMonthDay = isoDay(200).slice(5)

const user = (birthDate: string): UserProfile => ({
  name: 'Marcelo R Queiroz', email: 'mrqstudio@gmail.com', role: 'admin', birthDate,
})

describe('janela de aniversário', () => {
  test('destaca quem faz aniversário nos 10 dias seguintes', () => {
    const result = upcomingBirthday(user('1988-12-04'), new Date(2026, 10, 25))
    expect(result).toMatchObject({ name: 'Marcelo R Queiroz', day: 4, daysUntil: 9 })
    expect(result?.month).toBe('dezembro')
  })

  test('destaca no próprio dia do aniversário', () => {
    const result = upcomingBirthday(user('1988-12-04'), new Date(2026, 11, 4))
    expect(result).toMatchObject({ day: 4, daysUntil: 0 })
  })

  test('atravessa o fim do ano', () => {
    const result = upcomingBirthday(user('1988-01-02'), new Date(2026, 11, 28))
    expect(result).toMatchObject({ day: 2, daysUntil: 5, month: 'janeiro' })
  })

  test('ignora quem está fora da janela ou sem data', () => {
    expect(upcomingBirthday(user('1988-12-04'), new Date(2026, 10, 1))).toBeNull()
    expect(upcomingBirthday(user(''), new Date(2026, 10, 25))).toBeNull()
  })
})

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
  repo.db.songs = []
  repo.db.user = {
    ...repo.db.user,
    name: 'Marcelo R Queiroz',
    birthDate: `1988-${soonMonthDay}`,
    photo: 'data:image/png;base64,AAAA',
    profileCompletedAt: new Date().toISOString(),
  }
  saveSession({
    name: 'Marcelo R Queiroz', email: 'mrqstudio@gmail.com',
    picture: 'data:image/png;base64,GGGG', role: 'admin', remember: true,
    signedInAt: new Date().toISOString(), provider: 'google',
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

describe('destaque de aniversário no início', () => {
  test('mostra foto, nome, dia e parabéns dentro do banner', () => {
    render()
    const card = host?.querySelector<HTMLElement>('[data-birthday]')
    expect(card).not.toBeNull()
    expect(card?.querySelector('img[alt="Foto do aniversariante"]')?.getAttribute('src')).toContain('data:image/png')
    expect(card?.textContent).toContain('Feliz aniversário')
    expect(card?.textContent).toContain('Marcelo R Queiroz')
    const upcoming = upcomingBirthday(repo.db.user)
    expect(card?.textContent).toContain(`${upcoming?.day} de ${upcoming?.month}`)
    if (upcoming?.daysUntil === 0) expect(card?.textContent).toContain('Hoje é o seu dia!')
    else expect(card?.textContent).toContain(`Faltam ${upcoming?.daysUntil} dias`)
    expect(card?.textContent).toContain(`${ageFromBirthDate(repo.db.user.birthDate)} anos`)
  })

  test('usa a foto do Google quando não há foto cadastrada', async () => {
    repo.db.user.photo = ''
    await initializeRepository(repo)
    render()
    const img = host?.querySelector<HTMLImageElement>('img[alt="Foto do aniversariante"]')
    expect(img?.getAttribute('src')).toContain('GGGG')
  })

  test('troca a foto por iniciais se a imagem não carregar', () => {
    render()
    const img = host?.querySelector<HTMLImageElement>('img[alt="Foto do aniversariante"]')
    expect(img).not.toBeNull()
    act(() => { img?.dispatchEvent(new Event('error')) })
    expect(host?.querySelector('img[alt="Foto do aniversariante"]')).toBeNull()
    expect(host?.querySelector('[data-birthday]')?.textContent).toContain('MR')
  })

  test('não mostra o destaque fora da janela de 10 dias', async () => {
    repo.db.user.birthDate = `1988-${farMonthDay}`
    await initializeRepository(repo)
    render()
    expect(host?.querySelector('[data-birthday]')).toBeNull()
  })
})
