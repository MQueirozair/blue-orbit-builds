import { OWNER, sessionProfileUpdates, type AuthSession } from './auth'
import { store } from './store'
import { getCloudUser, syncCloud } from './cloud'

/**
 * Ordem importa: baixa o cadastro da nuvem antes de aplicar a identidade do Google.
 * Assim nascimento, telefone e demais dados vindos de outro dispositivo não são
 * sobrescritos pelo perfil básico retornado pelo login.
 */
export async function restoreIdentity(session: AuthSession | null): Promise<void> {
  if (session && (await getCloudUser())) {
    await syncCloud().catch(() => undefined)
  }
  const current = store.get().user
  if (session) {
    store.updateUser(sessionProfileUpdates(session, current))
  } else if (!current.email || current.email === 'musico@mrqcifras.local' || current.name === 'Músico' || current.email === OWNER.email) {
    store.updateUser({ name: OWNER.name, email: OWNER.email, role: 'admin' })
  }
}
