import { useEffect, useState } from 'react'
import { Cloud, CloudOff, ExternalLink, LogIn, RefreshCw, TriangleAlert } from 'lucide-react'
import { getLastCloudSyncAt, onCloudStatus, syncCloud, type CloudStatus } from '../lib/cloud/sync'
import { getCloudUser, isCloudConfigured, onCloudAuth, signInCloudWithGoogle, type CloudUser } from '../lib/cloud/auth'
import { isNativeApp, SITE_URL } from '../lib/platform'
import { Button } from './ui'

const labels: Record<CloudStatus, string> = {
  idle: 'Nuvem',
  offline: 'Offline',
  syncing: 'Sincronizando…',
  synced: 'Sincronizado',
  signedout: 'Não conectado',
  error: 'Erro',
}

const icons = {
  idle: CloudOff,
  offline: CloudOff,
  syncing: RefreshCw,
  synced: Cloud,
  signedout: CloudOff,
  error: TriangleAlert,
}

function when(ms: number | null): string {
  if (!ms) return 'nunca sincronizado'
  return new Date(ms).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

/**
 * Selo da nuvem Supabase. `full` mostra e-mail e última sincronização
 * (usado em Conta/Offline/Admin). `iconsOnly` esconde os nomes visíveis,
 * deixando-os no tooltip (usado nos menus do topo).
 */
export default function CloudBadge({ full = false, iconsOnly = false }: { full?: boolean; iconsOnly?: boolean }) {
  const configured = isCloudConfigured()
  const [status, setStatus] = useState<CloudStatus>('idle')
  const [user, setUser] = useState<CloudUser | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [lastSync, setLastSync] = useState<number | null>(() => getLastCloudSyncAt())

  useEffect(() => onCloudStatus(setStatus), [])
  useEffect(() => onCloudAuth(setUser), [])

  // O Google bloqueia o login dentro do WebView do app instalado.
  if (isNativeApp()) {
    return <span className="flex flex-wrap items-center gap-2" aria-live="polite">
      <span title="Nuvem no site" aria-label="Nuvem no site" className="inline-flex items-center gap-1 rounded-pill border border-border px-2 py-0.5 text-[11px] font-semibold text-muted"><CloudOff size={12} />{!iconsOnly && 'Nuvem no site'}</span>
      <a href={`${SITE_URL}/account`} target="_blank" rel="noreferrer" title="Sincronizar pelo site" aria-label="Sincronizar pelo site" className="text-[11px] font-semibold text-accent hover:underline">
        <ExternalLink size={12} />{!iconsOnly && 'Sincronizar pelo site'}
      </a>
    </span>
  }

  if (!configured) {
    if (!full) return null
    return <span title="Supabase não configurado" aria-label="Supabase não configurado" className="inline-flex items-center gap-1 rounded-pill border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
      <TriangleAlert size={12} />{!iconsOnly && 'Supabase não configurado'}
    </span>
  }

  const Icon = icons[status]
  const statusTitle = `${labels[status]} · Última sincronização: ${when(lastSync)}`

  async function connect() {
    setBusy(true); setError('')
    try {
      await signInCloudWithGoogle()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível abrir o login.')
      setBusy(false)
    }
  }

  async function syncNow() {
    setBusy(true); setError('')
    try {
      const result = await syncCloud()
      setLastSync(getLastCloudSyncAt())
      if (result.status === 'error' || result.status === 'signedout') setError(result.message ?? 'Não foi possível sincronizar.')
    } finally { setBusy(false) }
  }

  return <div className={full ? 'space-y-2' : 'inline-flex flex-wrap items-center gap-2'}>
    <span className="inline-flex items-center gap-1 rounded-pill border border-border bg-surface-2/60 px-2 py-0.5 text-[11px] font-semibold text-muted" title={statusTitle} aria-label={statusTitle}>
      <Icon size={12} className={status === 'syncing' ? 'animate-spin' : status === 'synced' ? 'text-success' : ''} />
      {iconsOnly ? <span className="sr-only">{labels[status]}</span> : labels[status]}
    </span>
    {user
      ? <Button size="sm" variant="ghost" onClick={syncNow} disabled={busy} title="Sincronizar agora" aria-label="Sincronizar agora">
          <RefreshCw size={13} className={busy ? 'animate-spin' : ''} />{!iconsOnly && 'Sincronizar agora'}
        </Button>
      : <Button size="sm" variant="secondary" onClick={connect} disabled={busy} title="Conectar Supabase" aria-label="Conectar Supabase">
          <LogIn size={13} />{!iconsOnly && (busy ? 'Abrindo o Google…' : 'Conectar Supabase')}
        </Button>}
    {!iconsOnly && full && user && <p className="flex items-center gap-1 text-[11px] text-muted"><Cloud size={12} className="text-success" /> {user.email || user.name} · {when(lastSync)}</p>}
    {error && <p role="alert" className="text-[11px] text-danger">{error}</p>}
  </div>
}
