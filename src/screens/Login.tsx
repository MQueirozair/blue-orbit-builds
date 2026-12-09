import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Chrome, ExternalLink, LogOut, ShieldCheck, Music2 } from 'lucide-react'
import { Button, Card } from '../components/ui'
import { clearSession, isGoogleLoginConfigured, OWNER, roleLabel, signInLocal, signInWithGoogle, useAuth } from '../lib/auth'
import { isNativeApp, NATIVE_LOGIN_HINT, SITE_URL } from '../lib/platform'

export default function Login() {
  const { session } = useAuth()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const [remember, setRemember] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(params.get('authError') || '')
  const configured = isGoogleLoginConfigured()
  const native = isNativeApp()

  async function entrar() {
    setBusy(true)
    setError('')
    try {
      await signInWithGoogle(remember)
      // Se a conta do Supabase já estiver conectada, envia o acervo sem esperar o ciclo automático.
      void import('../lib/cloud').then((m) => m.syncCloud()).catch(() => undefined)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível entrar.')
      setBusy(false)
    }
  }

  return <div className="flex min-h-[70vh] items-center justify-center">
    <div className="w-full max-w-md space-y-4">
      <div className="text-center">
        <Music2 size={48} className="mx-auto text-accent" />
        <h1 className="mt-4 text-display font-bold text-accent">MRQ Cifras</h1>
        <p className="mt-2 text-sm text-muted">Sua música, do seu jeito. Sem anúncio, sem pressa.</p>
      </div>

      {session ? <Card className="p-5 text-center">
        <CheckCircle2 size={32} className="mx-auto text-emerald-300" />
        <p className="mt-3 text-sm text-muted">Você está conectado como</p>
        <p className="text-lg font-bold text-text">{session.name}</p>
        <p className="text-xs text-muted">{session.email}</p>
        <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-accent/15 px-3 py-1 text-xs font-bold text-accent">
          <ShieldCheck size={13} /> {roleLabel(session)}
        </span>
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          <Button variant="primary" onClick={() => nav('/home')}>Entrar no acervo</Button>
          <Button variant="secondary" onClick={() => { clearSession(); nav('/login') }}><LogOut size={15} /> Sair</Button>
        </div>
      </Card> : <Card className="p-5">
        {native ? <>
          <h2 className="text-lg font-bold text-text">Entrada com Google no app instalado</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">{NATIVE_LOGIN_HINT}</p>
          <a href={`${SITE_URL}/login`} target="_blank" rel="noreferrer"
            className="btn-primary mt-4 inline-flex w-full items-center justify-center gap-2">
            <ExternalLink size={16} /> Abrir o site para entrar
          </a>
          <p className="mt-3 text-[11px] leading-relaxed text-muted">Ao voltar, toque em <strong className="text-text">Entrar neste dispositivo</strong> para usar as cifras salvas aqui.</p>
        </> : <>
          <h2 className="text-lg font-bold text-text">Entrar com o Google</h2>
          <p className="mt-1 text-xs text-muted">Use sua conta Google para entrar. Seus dados continuam neste dispositivo.</p>
          <Button variant="primary" className="mt-4 w-full" disabled={!configured || busy} onClick={entrar}>
            <Chrome size={17} /> {busy ? 'Abrindo o Google…' : 'Continuar com o Google'}
          </Button>
          {!configured && <p className="mt-2 text-xs text-amber-300">Login do Google não configurado nesta instalação.</p>}
          {error && <p role="alert" className="mt-2 rounded-md border border-danger bg-danger/5 p-2 text-xs text-danger">{error}</p>}
          <label className="mt-4 flex cursor-pointer items-start gap-2 rounded-md border border-border bg-bg/40 p-3">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--color-accent)]" checked={remember} onChange={(e) => setRemember(e.target.checked)} aria-label="Manter-me conectado neste dispositivo" />
            <span><span className="block text-sm font-medium text-text">Manter-me conectado neste dispositivo</span>
              <span className="block text-[11px] text-muted">Salva a sessão mesmo depois de fechar o app. Sem esta opção, a sessão dura só enquanto a aba estiver aberta.</span></span>
          </label>
        </>}
        <p className="mt-4 text-center text-[11px] text-muted">Dono do projeto: {OWNER.name} · {OWNER.email} · <strong className="text-accent">Admin Plus</strong></p>
      </Card>}

      <div className="text-center">
        <button type="button" className="link text-sm" onClick={() => { signInLocal(); nav('/home') }}>Entrar neste dispositivo</button>
        <span className="mx-2 text-muted">·</span>
        <Link to="/landing" className="link text-sm">Ver a apresentação</Link>
      </div>
    </div>
  </div>
}
