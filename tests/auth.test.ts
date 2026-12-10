import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import {
  AuthSession, DEFAULT_GRANTS, OWNER, PERMISSIONS, ROLES, applyGoogleToken, can, clearSession, getSession,
  googleProfileFields, isAdminPlus, isGoogleLoginOriginAllowed, normalizeRole, readGrants, resetGrants, roleLabel, saveGrants,
  saveSession, sessionProfileUpdates, setRoleGrants, signInLocal,
} from '../src/lib/auth'

const session = (role: AuthSession['role'], email = 'musico@mrqcifras.local'): AuthSession => ({
  name: 'Teste', email, role, remember: true, signedInAt: new Date().toISOString(), provider: 'google',
})

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('perfis e papéis', () => {
  test('extrai todos os campos disponíveis do perfil do Google', () => {
    expect(googleProfileFields({
      sub: '1234567890', name: 'Marcelo R Queiroz', given_name: 'Marcelo', family_name: 'Queiroz',
      picture: 'https://example.com/foto.jpg', email: 'mrqstudio@gmail.com',
      email_verified: true, locale: 'pt-BR',
    })).toEqual({
      name: 'Marcelo R Queiroz', givenName: 'Marcelo', familyName: 'Queiroz',
      picture: 'https://example.com/foto.jpg', email: 'mrqstudio@gmail.com',
      emailVerified: true, googleSub: '1234567890', locale: 'pt-BR',
    })
  })

  test('o Marcelo é o dono, fica como Administrador e aparece como Admin Plus', () => {
    const me = session('admin', OWNER.email)
    expect(isAdminPlus(me)).toBe(true)
    expect(roleLabel(me)).toBe('Admin Plus')
    expect(roleLabel(session('moderator'))).toBe('Moderador')
    expect(roleLabel(session('leader'))).toBe('Pr. Líder')
    expect(roleLabel(session('user'))).toBe('Usuário')
  })

  test('normaliza papéis antigos e desconhecidos', () => {
    expect(normalizeRole('admin')).toBe('admin')
    expect(normalizeRole('leader')).toBe('leader')
    expect(normalizeRole('Administrador')).toBe('admin')
    expect(normalizeRole('Pr. Líder')).toBe('leader')
    expect(normalizeRole('Moderador')).toBe('moderator')
    expect(normalizeRole('')
    ).toBe('user')
  })

  test('existe uma matriz completa de privilégios para todos os papéis', () => {
    expect(ROLES.map((r) => r.id)).toEqual(['admin', 'moderator', 'leader', 'user'])
    expect(PERMISSIONS.length).toBeGreaterThanOrEqual(30)
    expect(new Set(PERMISSIONS.map((p) => p.id)).size).toBe(PERMISSIONS.length)
    for (const role of ROLES) expect(readGrants()[role.id].length).toBeGreaterThan(0)
  })
})

describe('permissões', () => {
  test('administrador pode tudo; moderador, líder e usuário têm limites', () => {
    for (const permission of PERMISSIONS) expect(can(permission.id, 'admin'), permission.id).toBe(true)
    expect(can('admin.database', 'moderator')).toBe(false)
    expect(can('admin.roles', 'moderator')).toBe(false)
    expect(can('songs.delete', 'leader')).toBe(false)
    expect(can('admin.access', 'leader')).toBe(false)
    expect(can('songs.create', 'leader')).toBe(true)
    expect(can('repertoires.present', 'leader')).toBe(true)
    expect(can('admin.access', 'user')).toBe(false)
    expect(can('songs.view', 'user')).toBe(true)
  })

  test('o administrador pode escolher o que cada papel faz', () => {
    const next = setRoleGrants('leader', ['songs.view', 'songs.create'])
    saveGrants(next)
    expect(readGrants().leader).toEqual(['songs.view', 'songs.create'])
    expect(can('songs.edit', session('leader'))).toBe(false)
    expect(can('songs.create', session('leader'))).toBe(true)
    expect(readGrants().admin).toEqual(DEFAULT_GRANTS.admin)
    resetGrants()
    expect(readGrants()).toEqual(DEFAULT_GRANTS)
  })

  test('o dono Admin Plus mantém acesso total mesmo se a matriz for alterada', () => {
    saveGrants({ ...DEFAULT_GRANTS, admin: ['songs.view'] })
    const me = { ...session('admin', OWNER.email), remember: true }
    expect(can('admin.database', me)).toBe(true)
    expect(can('settings.edit', me)).toBe(true)
  })

  test('sem sessão, vale o papel usuário', () => {
    expect(can('songs.view')).toBe(true)
    expect(can('admin.access')).toBe(false)
  })
})

describe('lembrar login', () => {
  test('lembrar login salva no localStorage e sobrevive à aba', () => {
    const me = { ...session('admin', OWNER.email), remember: true }
    saveSession(me)
    expect(localStorage.getItem('mrqcifras.auth.session')).toBeTruthy()
    expect(getSession()?.email).toBe(OWNER.email)
  })

  test('sem lembrar login a sessão fica só na aba', () => {
    const me = { ...session('moderator'), remember: false }
    saveSession(me)
    expect(localStorage.getItem('mrqcifras.auth.session')).toBeNull()
    expect(getSession()?.role).toBe('moderator')
    sessionStorage.clear()
    expect(getSession()).toBeNull()
  })

  test('sair apaga a sessão nos dois lugares', () => {
    saveSession({ ...session('admin', OWNER.email), remember: true })
    clearSession()
    expect(getSession()).toBeNull()
  })
})

describe('identidade aplicada ao perfil', () => {
  test('traz a foto e os dados do Google para o cadastro', () => {
    expect(sessionProfileUpdates({
      ...session('admin', OWNER.email), picture: 'data:image/png;base64,GGGG',
      givenName: 'Marcelo', familyName: 'Queiroz', locale: 'pt-BR', googleSub: '123',
    })).toMatchObject({
      name: 'Teste', email: OWNER.email, role: 'admin', photo: 'data:image/png;base64,GGGG',
      givenName: 'Marcelo', familyName: 'Queiroz', locale: 'pt-BR', googleSub: '123',
    })
  })

  test('não apaga a foto já cadastrada quando a sessão não traz foto', () => {
    expect(sessionProfileUpdates(session('user'))).not.toHaveProperty('photo')
  })

  test('respeita a foto removida pelo usuário', () => {
    const me = { ...session('user'), picture: 'data:image/png;base64,GGGG' }
    expect(sessionProfileUpdates(me, { photoRemoved: true })).not.toHaveProperty('photo')
  })

  test('não substitui a foto cadastrada pela foto do Google', () => {
    const me = { ...session('user'), picture: 'data:image/png;base64,GGGG' }
    expect(sessionProfileUpdates(me, { photo: 'data:image/png;base64,AAAA' }))
      .toMatchObject({ photo: 'data:image/png;base64,AAAA' })
  })

  test('entrar sem Google ainda cria uma sessão local', () => {
    const local = signInLocal()
    expect(local.provider).toBe('local')
    expect(getSession()?.email).toBe('musico@mrqcifras.local')
  })

  test('o token do Google vira sessão do app e persiste no dispositivo', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        sub: '1234567890', name: 'Marcelo R Queiroz', given_name: 'Marcelo',
        family_name: 'Queiroz', picture: 'data:image/png;base64,GGGG',
        email: 'mrqstudio@gmail.com', email_verified: true, locale: 'pt-BR',
      }),
    }))
    await applyGoogleToken('token-123', true, 3600)
    expect(getSession()?.provider).toBe('google')
    expect(getSession()?.picture).toBe('data:image/png;base64,GGGG')
    expect(localStorage.getItem('mrqcifras.auth.session')).toContain('mrqstudio@gmail.com')
  })
})

describe('origem do login com Google', () => {
  test('permite localhost e o site oficial', () => {
    expect(isGoogleLoginOriginAllowed('http://localhost:5173')).toBe(true)
    expect(isGoogleLoginOriginAllowed('http://127.0.0.1:5173')).toBe(true)
    expect(isGoogleLoginOriginAllowed('https://mrq-cifras.pages.dev')).toBe(true)
  })

  test('bloqueia IP da rede local usado na prévia (origin_mismatch do Google)', () => {
    expect(isGoogleLoginOriginAllowed('http://192.168.200.222:5174')).toBe(false)
    expect(isGoogleLoginOriginAllowed('http://192.168.200.222')).toBe(false)
    expect(isGoogleLoginOriginAllowed('não é url')).toBe(false)
  })
})
