import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { AuthSession } from '../src/lib/auth'
import { saveSession } from '../src/lib/auth'
import { emptyDb, type DB, type Repository } from '../src/lib/db'
import { initializeRepository, store } from '../src/lib/store'
import { mergeSnapshots } from '../src/lib/sync/merge'
import { getCloudUser, syncCloud } from '../src/lib/cloud'
import { restoreIdentity } from '../src/lib/bootstrap'

vi.mock('../src/lib/cloud', () => ({
  getCloudUser: vi.fn().mockResolvedValue(null),
  syncCloud: vi.fn().mockResolvedValue({ status: 'synced', conflicts: 0 }),
}))

class FakeRepository implements Repository {
  db: DB = emptyDb()
  async load() { return structuredClone(this.db) }
  async save(db: DB) { this.db = structuredClone(db); return true }
}

const repo = new FakeRepository()

const cloudUser = { id: 'user-1', email: 'mrqstudio@gmail.com', name: 'Marcelo R Queiroz', picture: '' }

const session = (): AuthSession => ({
  name: 'Marcelo R Queiroz', email: 'mrqstudio@gmail.com', picture: 'data:image/png;base64,GGGG',
  givenName: 'Marcelo', familyName: 'Queiroz', locale: 'pt-BR', role: 'admin',
  remember: true, signedInAt: new Date().toISOString(), provider: 'google',
})

beforeEach(async () => {
  localStorage.clear()
  sessionStorage.clear()
  vi.mocked(syncCloud).mockClear()
  vi.mocked(getCloudUser).mockResolvedValue(null)
  repo.db = emptyDb()
  repo.db.user = {
    ...repo.db.user,
    name: 'Músico', email: 'musico@mrqcifras.local',
    birthDate: '1980-01-01', phone: '(11) 11111-1111',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
  await initializeRepository(repo)
})

describe('restauração dos dados no Supabase', () => {
  test('sem conta do Supabase o boot não tenta sincronizar', async () => {
    saveSession(session())
    await restoreIdentity(session())
    expect(syncCloud).not.toHaveBeenCalled()
  })

  test('updateUser atualiza updatedAt para o merge remoto aceitar os dados', () => {
    store.updateUser({ phone: '(21) 99999-8888' })
    expect(store.get().user.updatedAt!).not.toBe('2026-01-01T00:00:00.000Z')
    expect(store.get().user.phone).toBe('(21) 99999-8888')
  })

  test('o boot baixa a nuvem antes de aplicar a identidade e preserva nascimento e telefone', async () => {
    vi.mocked(getCloudUser).mockResolvedValue(cloudUser)
    saveSession(session())
    const remote = structuredClone(repo.db)
    remote.user = {
      ...remote.user, name: 'Marcelo Remoto', birthDate: '1973-12-03',
      phone: '(11) 98491-3250', updatedAt: '2030-01-01T00:00:00.000Z',
    }
    vi.mocked(syncCloud).mockImplementationOnce(async () => {
      const merged = mergeSnapshots(store.get(), remote)
      store.applyRemote(merged.db)
      return { status: 'synced', conflicts: 0 }
    })
    await restoreIdentity(session())
    expect(syncCloud).toHaveBeenCalledTimes(1)
    expect(store.get().user.birthDate).toBe('1973-12-03')
    expect(store.get().user.phone).toBe('(11) 98491-3250')
    expect(store.get().user.name).toBe('Marcelo R Queiroz')
    expect(store.get().user.photo).toBe('data:image/png;base64,GGGG')
  })
})
