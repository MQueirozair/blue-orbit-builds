import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity, AlertTriangle, ArrowRight, BarChart3, BookOpen, Boxes, Brain, CheckCircle2,
  ChevronDown, ChevronRight, Clipboard, Database, Download, FileJson, FileSpreadsheet,
  Filter, Flame, HardDrive, Heart, Key, ListMusic, MessageSquare, Music2, Play, Plus, RefreshCw,
  RotateCcw, Save, Search, Settings, Shield, Sparkles, Trash2, Upload, Users, Wand2,
  X, Zap,
} from 'lucide-react'
import { useDb, store, useStorageError, STORAGE_LIMIT_BYTES } from '../lib/store'
import { useSettings } from '../lib/settings'
import { isFeatureEnabled } from '../lib/featureFlags'
import { isCloudConfigured, onCloudStatus, syncCloud, type CloudStatus } from '../lib/cloud'
import CloudBadge from '../components/CloudBadge'
import CloudPanel from '../components/admin/CloudPanel'
import { connectImportedDatabase, importedApplied } from '../lib/db/imported'
import {
  DEFAULT_GRANTS, OWNER, PERMISSIONS, ROLES, isAdminPlus, normalizeRole, readGrants,
  readRoleAssignments, resetGrants, roleLabel, saveGrants, saveRoleAssignment, useAuth,
  type Grants, type Role,
} from '../lib/auth'
import { Button, Card, EmptyState, Field, Modal, PageTitle, Select, Tabs, Textarea, useToast } from '../components/ui'

type TabId = 'overview' | 'analytics' | 'users' | 'permissions' | 'content' | 'importexport' | 'database' | 'cloud' | 'health' | 'system' | 'maintenance' | 'audit'

const TAB_PERMISSION: Partial<Record<TabId, string>> = {
  users: 'admin.users', permissions: 'admin.roles', content: 'admin.content',
  importexport: 'admin.content', database: 'admin.database', cloud: 'admin.database', system: 'admin.system',
  maintenance: 'admin.maintenance', audit: 'admin.audit',
}

const TABS: { id: TabId; label: string }[] = [
  { id: 'overview', label: 'Visão geral' },
  { id: 'analytics', label: 'Relatórios' },
  { id: 'users', label: 'Usuários' },
  { id: 'permissions', label: 'Permissões' },
  { id: 'content', label: 'Conteúdo' },
  { id: 'importexport', label: 'Importar/Exportar' },
  { id: 'database', label: 'Banco de Dados' },
  { id: 'cloud', label: 'Supabase' },
  { id: 'health', label: 'Saúde dos Dados' },
  { id: 'system', label: 'Sistema' },
  { id: 'maintenance', label: 'Manutenção' },
  { id: 'audit', label: 'Auditoria' },
]

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function Kpi({ icon: Icon, value, label, hint, tone = 'accent' }: {
  icon: typeof Music2; value: number | string; label: string; hint?: string
  tone?: 'accent' | 'emerald' | 'amber' | 'rose' | 'sky'
}) {
  const tones: Record<string, string> = {
    accent: 'bg-accent/10 text-accent',
    emerald: 'bg-emerald-500/10 text-emerald-300',
    amber: 'bg-amber-500/10 text-amber-300',
    rose: 'bg-rose-500/10 text-rose-300',
    sky: 'bg-sky-500/10 text-sky-300',
  }
  return (
    <Card className="p-4">
      <div className="flex items-center gap-3">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${tones[tone]}`}><Icon size={18} /></div>
        <div className="min-w-0">
          <div className="text-2xl font-bold tabular-nums text-text">{value}</div>
          <div className="text-xs font-medium text-muted">{label}</div>
          {hint && <div className="text-[10px] text-muted/80">{hint}</div>}
        </div>
      </div>
    </Card>
  )
}

function Section({ title, hint, children, actions }: { title: string; hint?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <Card className="p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-text">{title}</h2>
          {hint && <p className="text-[11px] text-muted">{hint}</p>}
        </div>
        {actions}
      </div>
      {children}
    </Card>
  )
}

function Bar({ value, max, color = 'bg-accent' }: { value: number; max: number; color?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <div className="h-2 overflow-hidden rounded-pill bg-surface-2">
      <div className={`h-full rounded-pill ${color}`} style={{ width: `${pct}%` }} />
    </div>
  )
}

function logAction(action: string, details = '') {
  try {
    const raw = localStorage.getItem('mrqCifrasAdminAudit') || '[]'
    const list = JSON.parse(raw) as { at: string; action: string; details: string }[]
    list.unshift({ at: new Date().toISOString(), action, details })
    localStorage.setItem('mrqCifrasAdminAudit', JSON.stringify(list.slice(0, 200)))
  } catch { /* ignore */ }
}

export default function Admin() {
  const db = useDb()
  const toast = useToast()
  const { session, can } = useAuth()
  const [grants, setGrants] = useState<Grants>(() => readGrants())
  const [roleAssign, setRoleAssign] = useState<Record<string, Role>>(() => readRoleAssignments())
  const storageError = useStorageError()
  const settings = useSettings()
  const [tab, setTab] = useState<TabId>('overview')
  const [syncStatus, setSyncStatus] = useState<CloudStatus>('idle')
  const [syncing, setSyncing] = useState(false)
  const [editingUser, setEditingUser] = useState(false)
  const [userDraft, setUserDraft] = useState(db.user)
  const [newUserName, setNewUserName] = useState('')
  const [newUserEmail, setNewUserEmail] = useState('')
  const [contentTab, setContentTab] = useState<'songs' | 'repertoires' | 'groups' | 'notes' | 'comments'>('songs')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<'name' | 'date' | 'size'>('date')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [showConfirm, setShowConfirm] = useState<{ title: string; body: string; action: () => void } | null>(null)
  const [importing, setImporting] = useState(false)
  const [maintLog, setMaintLog] = useState<string[]>([])
  const [auditFilter, setAuditFilter] = useState('')
  const [importPreview, setImportPreview] = useState<{ raw: string; counts: { songs: number; repertoires: number; groups: number } } | null>(null)
  const [importDryRun, setImportDryRun] = useState(true)
  const [healthRan, setHealthRan] = useState(false)
  const [csvCopied, setCsvCopied] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const backupRef = useRef<HTMLInputElement>(null)
  const importRef = useRef<HTMLInputElement>(null)

  useEffect(() => { return onCloudStatus((s) => setSyncStatus(s)) }, [])
  useEffect(() => { setUserDraft(db.user) }, [db.user])

  const usedMB = store.usedBytes() / 1024 / 1024
  const usedPct = Math.min(100, (usedMB / (STORAGE_LIMIT_BYTES / 1024 / 1024)) * 100)

  // ---- derived data ----
  const songsSorted = useMemo(() => {
    let list = [...db.songs]
    if (query.trim()) {
      const q = query.toLowerCase()
      list = list.filter((s) => s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q) || s.key.toLowerCase().includes(q) || s.genre.toLowerCase().includes(q))
    }
    list.sort((a, b) => {
      if (sort === 'name') return a.title.localeCompare(b.title)
      if (sort === 'size') return (b.content?.length || 0) - (a.content?.length || 0)
      return new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()
    })
    return list
  }, [db.songs, query, sort])

  const repsSorted = useMemo(() => {
    let list = [...db.repertoires]
    if (query.trim()) {
      const q = query.toLowerCase()
      list = list.filter((r) => r.name.toLowerCase().includes(q) || r.category.toLowerCase().includes(q) || r.location.toLowerCase().includes(q))
    }
    list.sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name)
      if (sort === 'size') return b.songs.length - a.songs.length
      return new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()
    })
    return list
  }, [db.repertoires, query, sort])

  const groupsSorted = useMemo(() => {
    let list = [...db.groups]
    if (query.trim()) {
      const q = query.toLowerCase()
      list = list.filter((g) => g.name.toLowerCase().includes(q) || g.status.toLowerCase().includes(q))
    }
    list.sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : 0)
    return list
  }, [db.groups, query, sort])

  const notesSorted = useMemo(() => {
    let list = [...db.notes]
    if (query.trim()) {
      const q = query.toLowerCase()
      list = list.filter((n) => n.body.toLowerCase().includes(q))
    }
    return list
  }, [db.notes, query])

  const commentsSorted = useMemo(() => {
    let list = [...db.comments]
    if (query.trim()) {
      const q = query.toLowerCase()
      list = list.filter((c) => c.body.toLowerCase().includes(q) || c.author.toLowerCase().includes(q))
    }
    return list
  }, [db.comments, query])

  const topArtists = useMemo(() => {
    const m = new Map<string, number>()
    db.songs.forEach((s) => { const a = s.artist?.trim() || 'Sem artista'; m.set(a, (m.get(a) || 0) + 1) })
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10)
  }, [db.songs])

  const topKeys = useMemo(() => {
    const m = new Map<string, number>()
    db.songs.forEach((s) => { m.set(s.key || '?', (m.get(s.key || '?') || 0) + 1) })
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)
  }, [db.songs])

  const topGenres = useMemo(() => {
    const m = new Map<string, number>()
    db.songs.forEach((s) => { const g = s.genre?.trim() || 'Sem gênero'; m.set(g, (m.get(g) || 0) + 1) })
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10)
  }, [db.songs])

  const bpmBuckets = useMemo(() => {
    const buckets = { '<60': 0, '60-80': 0, '81-100': 0, '101-120': 0, '121-140': 0, '>140': 0, 'sem BPM': 0 }
    db.songs.forEach((s) => {
      const b = s.bpm || 0
      if (!b) buckets['sem BPM']++
      else if (b < 60) buckets['<60']++
      else if (b <= 80) buckets['60-80']++
      else if (b <= 100) buckets['81-100']++
      else if (b <= 120) buckets['101-120']++
      else if (b <= 140) buckets['121-140']++
      else buckets['>140']++
    })
    return Object.entries(buckets)
  }, [db.songs])

  const topPlayed = useMemo(() => [...db.songs].sort((a, b) => (b.playCount || 0) - (a.playCount || 0)).slice(0, 8), [db.songs])

  const recentActivity = useMemo(() => {
    const items: { kind: string; title: string; at: string; id: string }[] = []
    db.songs.forEach((s) => items.push({ kind: 'Cifra', title: s.title, at: s.updatedAt || s.createdAt, id: s.id }))
    db.repertoires.forEach((r) => items.push({ kind: 'Repertório', title: r.name, at: r.updatedAt || r.createdAt, id: r.id }))
    db.groups.forEach((g) => items.push({ kind: 'Grupo', title: g.name, at: g.updatedAt || new Date().toISOString(), id: g.id }))
    return items.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 12)
  }, [db])

  const auditLog = useMemo(() => {
    try {
      const raw = localStorage.getItem('mrqCifrasAdminAudit') || '[]'
      const list = JSON.parse(raw) as { at: string; action: string; details: string }[]
      if (!auditFilter.trim()) return list
      const q = auditFilter.toLowerCase()
      return list.filter((e) => e.action.toLowerCase().includes(q) || e.details.toLowerCase().includes(q))
    } catch { return [] }
  }, [auditFilter, tab])

  const extraUsers = store.extraRows('users') as { id: string; name: string; email: string; role?: string; createdAt?: string }[]

  // ---- helpers ----
  const log = (action: string, details = '') => { logAction(action, details); setMaintLog((l) => [`${new Date().toLocaleTimeString('pt-BR')} · ${action}${details ? ' — ' + details : ''}`, ...l].slice(0, 60)) }

  const saveUser = () => {
    store.updateUser(userDraft)
    log('Perfil atualizado', userDraft.name)
    toast('success', 'Perfil salvo.')
  }

  const addUser = () => {
    if (!newUserName.trim()) { toast('error', 'Informe o nome.'); return }
    store.addExtraRow('users', { name: newUserName.trim(), email: newUserEmail.trim() || `${newUserName.trim().toLowerCase().replace(/\s+/g, '.')}@local`, role: 'user', createdAt: new Date().toISOString() })
    log('Usuário adicionado', newUserName.trim())
    setNewUserName(''); setNewUserEmail('')
    toast('success', 'Usuário adicionado.')
  }

  const removeUser = (id: string, name: string) => {
    store.patch((d) => {
      const rows = (d.sync.extraTables?.users as { id: string }[] | undefined) || []
      d.sync.extraTables = d.sync.extraTables || {}
      d.sync.extraTables.users = rows.filter((u) => u.id !== id)
    })
    log('Usuário removido', name)
    toast('info', 'Usuário removido.')
  }

  const toggleSelect = (id: string) => setSelected((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })
  const selectAll = (ids: string[]) => setSelected(new Set(ids))
  const clearSelection = () => setSelected(new Set())

  const bulkDeleteSongs = () => {
    const ids = [...selected]
    setShowConfirm({
      title: `Excluir ${ids.length} cifra(s)?`,
      body: 'Esta ação não pode ser desfeita. As cifras selecionadas serão removidas do acervo local.',
      action: () => {
        ids.forEach((id) => store.deleteSong(id))
        log('Exclusão em lote', `${ids.length} cifras`)
        toast('success', `${ids.length} cifra(s) excluída(s).`)
        clearSelection()
      },
    })
  }

  const bulkDeleteReps = () => {
    const ids = [...selected]
    setShowConfirm({
      title: `Excluir ${ids.length} repertório(s)?`,
      body: 'Esta ação não pode ser desfeita.',
      action: () => {
        ids.forEach((id) => store.deleteRepertoire(id))
        log('Exclusão em lote', `${ids.length} repertórios`)
        toast('success', `${ids.length} repertório(s) excluído(s).`)
        clearSelection()
      },
    })
  }

  const bulkDeleteGroups = () => {
    const ids = [...selected]
    setShowConfirm({
      title: `Excluir ${ids.length} grupo(s)?`,
      body: 'Esta ação não pode ser desfeita.',
      action: () => {
        store.patch((d) => { d.groups = d.groups.filter((g) => !ids.includes(g.id)) })
        log('Exclusão em lote', `${ids.length} grupos`)
        toast('success', `${ids.length} grupo(s) excluído(s).`)
        clearSelection()
      },
    })
  }

  const exportSelectedSongs = () => {
    const chosen = db.songs.filter((s) => selected.has(s.id))
    const blob = new Blob([JSON.stringify(chosen, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = `cifras-selecionadas-${chosen.length}.json`; a.click(); URL.revokeObjectURL(url)
    log('Exportação', `${chosen.length} cifras selecionadas`)
    toast('success', `${chosen.length} cifra(s) exportada(s).`)
  }

  const backupAll = () => {
    const url = URL.createObjectURL(new Blob([store.exportJson()], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = `mrq-cifras-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(url)
    log('Backup completo', `${db.songs.length} cifras`)
    toast('success', 'Backup salvo no dispositivo.')
  }

  const restoreBackup = async (file?: File) => {
    if (!file) return
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error('Arquivo maior que 20 MB.')
      store.importJson(await file.text())
      log('Restauração', file.name)
      toast('success', 'Backup restaurado.')
    } catch (e) { toast('error', `Não foi possível restaurar: ${(e as Error).message}`) }
    if (backupRef.current) backupRef.current.value = ''
  }

  const connectDb = async () => {
    setImporting(true)
    try {
      const res = await connectImportedDatabase({ force: true })
      if (res.connected) { log('Base real conectada', `${res.songs} cifras`); toast('success', `Base conectada: ${res.songs} cifras.`) }
      else toast('info', res.reason === 'already' ? 'Base já conectada.' : 'Não foi possível conectar a base.')
    } catch (e) { toast('error', (e as Error).message) }
    finally { setImporting(false) }
  }

  const doSync = async () => {
    if (!isCloudConfigured()) {
      toast('info', 'Supabase não configurado. Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY em .env.local e execute a migração no SQL Editor do Supabase.')
      log('Sincronização', 'não configurada')
      return
    }
    setSyncing(true)
    try {
      const r = await syncCloud()
      log('Sincronização', r.status)
      toast(r.status === 'synced' ? 'success' : r.status === 'offline' || r.status === 'signedout' ? 'info' : 'error', r.message || (r.status === 'synced' ? 'Sincronizado.' : r.status === 'offline' ? 'Offline.' : r.status === 'signedout' ? 'Conecte o Supabase.' : 'Erro na sincronização.'))
    } finally { setSyncing(false) }
  }

  const clearPending = () => { store.clearPending(); log('Fila limpa'); toast('info', 'Fila de sincronização limpa.') }

  const resetStorageError = () => { try { sessionStorage.removeItem('mrqcifras.storageError') } catch { /* ignore */ }; toast('info', 'Aviso de armazenamento limpo.') }

  const cleanupOrphans = () => {
    const songIds = new Set(db.songs.map((s) => s.id))
    const repIds = new Set(db.repertoires.map((r) => r.id))
    let removedNotes = 0, removedComments = 0, fixedReps = 0
    store.patch((d) => {
      const beforeN = d.notes.length
      d.notes = d.notes.filter((n) => songIds.has(n.songId))
      removedNotes = beforeN - d.notes.length
      const beforeC = d.comments.length
      d.comments = d.comments.filter((c) => songIds.has(c.songId))
      removedComments = beforeC - d.comments.length
      d.repertoires.forEach((r) => {
        const before = r.songs.length
        r.songs = r.songs.filter((rs) => songIds.has(rs.songId))
        if (r.songs.length !== before) fixedReps++
      })
      // remove dangling group references
      d.repertoires.forEach((r) => { if (r.groupId && !d.groups.some((g) => g.id === r.groupId)) r.groupId = undefined })
    })
    const msg = `Notas: ${removedNotes}, comentários: ${removedComments}, repertórios ajustados: ${fixedReps}`
    log('Limpeza de órfãos', msg)
    toast('success', `Limpeza concluída. ${msg}`)
  }

  const dedupeSongs = () => {
    const seen = new Map<string, string>()
    const toDelete: string[] = []
    db.songs.forEach((s) => {
      const key = `${s.title.toLowerCase().trim()}::${s.artist.toLowerCase().trim()}`
      if (seen.has(key)) toDelete.push(s.id)
      else seen.set(key, s.id)
    })
    if (!toDelete.length) { toast('info', 'Nenhuma duplicata encontrada.'); return }
    setShowConfirm({
      title: `Remover ${toDelete.length} duplicata(s)?`,
      body: 'Mantém a primeira ocorrência de cada título+artista e remove as demais.',
      action: () => {
        toDelete.forEach((id) => store.deleteSong(id))
        log('Deduplicação', `${toDelete.length} cifras removidas`)
        toast('success', `${toDelete.length} duplicata(s) removida(s).`)
      },
    })
  }

  const normalizeKeys = () => {
    let changed = 0
    store.patch((d) => {
      d.songs.forEach((s) => {
        const k = (s.key || '').trim()
        if (k && k !== k.toUpperCase().charAt(0) + k.slice(1)) { /* noop check */ }
        const normalized = k.replace(/\s+/g, '').toUpperCase().replace(/([A-G])B$/, '$1b').replace(/([A-G])#$/, '$1#')
        // only normalize obvious lowercase full keys
        if (k && k !== k.charAt(0).toUpperCase() + k.slice(1).toLowerCase().replace('M', 'm')) {
          // keep simple: capitalize first letter only if fully lowercase
          if (k === k.toLowerCase()) { s.key = k.charAt(0).toUpperCase() + k.slice(1); changed++ }
        }
        void normalized
      })
    })
    log('Normalização de tons', `${changed} cifras`)
    toast('success', `${changed} tom(ns) normalizado(s).`)
  }

  const reindex = () => {
    store.patch((d) => {
      // re-sort songs by createdAt desc in place (cosmetic)
      d.songs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    })
    log('Reindexação', `${db.songs.length} cifras`)
    toast('success', 'Acervo reindexado.')
  }

  const seedDemo = () => {
    const before = db.songs.length
    store.reset()
    log('Dados de demonstração', `restaurado (${before} → ${store.get().songs.length})`)
    toast('info', 'Dados de demonstração restaurados.')
  }

  const clearAll = () => {
    setShowConfirm({
      title: 'Apagar TODOS os dados?',
      body: 'Cifras, repertórios, grupos, notas, comentários e perfil voltam ao estado inicial. Esta ação é irreversível.',
      action: () => {
        store.reset()
        try { localStorage.removeItem('mrqcifras.importedDb') } catch { /* ignore */ }
        log('Reset total', 'todos os dados')
        toast('success', 'Dados resetados.')
      },
    })
  }

  const clearCache = () => {
    try {
      if ('caches' in window) caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)))
      toast('success', 'Cache do navegador limpo.')
      log('Cache limpo')
    } catch { toast('error', 'Não foi possível limpar o cache.') }
  }

  const runHealth = () => { setHealthRan(true); log('Verificação de saúde', 'executada') }

  const healthChecks = useMemo(() => {
    const checks: { id: string; label: string; count: number; severity: 'ok' | 'warn' | 'error'; detail: string; fix?: () => void }[] = []
    const noTitle = db.songs.filter((s) => !s.title?.trim())
    checks.push({ id: 'no-title', label: 'Cifras sem título', count: noTitle.length, severity: noTitle.length ? 'error' : 'ok', detail: noTitle.map((s) => s.id).slice(0, 5).join(', ') || 'Nenhuma.' })
    const emptyContent = db.songs.filter((s) => !s.content?.trim())
    checks.push({ id: 'empty-content', label: 'Cifras sem conteúdo', count: emptyContent.length, severity: emptyContent.length ? 'warn' : 'ok', detail: emptyContent.map((s) => s.title).slice(0, 5).join(', ') || 'Nenhuma.' })
    const invalidKey = db.songs.filter((s) => !s.key || !/^[A-G][#b]?m?$/.test(s.key.trim()))
    checks.push({ id: 'invalid-key', label: 'Tons inválidos', count: invalidKey.length, severity: invalidKey.length ? 'warn' : 'ok', detail: invalidKey.map((s) => `${s.title} (${s.key})`).slice(0, 5).join(', ') || 'Nenhum.', fix: invalidKey.length ? normalizeKeys : undefined })
    const badUrls = db.songs.filter((s) => s.youtubeUrl && !/^https?:\/\//.test(s.youtubeUrl))
    checks.push({ id: 'bad-url', label: 'URLs do YouTube inválidas', count: badUrls.length, severity: badUrls.length ? 'warn' : 'ok', detail: badUrls.map((s) => s.title).slice(0, 5).join(', ') || 'Nenhuma.' })
    const dupMap = new Map<string, number>()
    db.songs.forEach((s) => { const k = `${s.title.toLowerCase().trim()}::${s.artist.toLowerCase().trim()}`; dupMap.set(k, (dupMap.get(k) || 0) + 1) })
    const dups = [...dupMap.values()].filter((v) => v > 1).reduce((a, b) => a + (b - 1), 0)
    checks.push({ id: 'dups', label: 'Cifras duplicadas (título+artista)', count: dups, severity: dups ? 'warn' : 'ok', detail: dups ? `${dups} duplicata(s) detectada(s).` : 'Nenhuma.', fix: dups ? dedupeSongs : undefined })
    const orphanNotes = db.notes.filter((n) => !db.songs.some((s) => s.id === n.songId))
    checks.push({ id: 'orphan-notes', label: 'Notas órfãs', count: orphanNotes.length, severity: orphanNotes.length ? 'warn' : 'ok', detail: `${orphanNotes.length} nota(s) sem cifra.`, fix: orphanNotes.length ? cleanupOrphans : undefined })
    const orphanComments = db.comments.filter((c) => !db.songs.some((s) => s.id === c.songId))
    checks.push({ id: 'orphan-comments', label: 'Comentários órfãos', count: orphanComments.length, severity: orphanComments.length ? 'warn' : 'ok', detail: `${orphanComments.length} comentário(s) sem cifra.`, fix: orphanComments.length ? cleanupOrphans : undefined })
    const brokenReps = db.repertoires.filter((r) => r.songs.some((rs) => !db.songs.some((s) => s.id === rs.songId)))
    checks.push({ id: 'broken-reps', label: 'Repertórios com cifras ausentes', count: brokenReps.length, severity: brokenReps.length ? 'warn' : 'ok', detail: brokenReps.map((r) => r.name).slice(0, 5).join(', ') || 'Nenhum.', fix: brokenReps.length ? cleanupOrphans : undefined })
    const emptyReps = db.repertoires.filter((r) => r.songs.length === 0)
    checks.push({ id: 'empty-reps', label: 'Repertórios vazios', count: emptyReps.length, severity: emptyReps.length ? 'info' as never : 'ok', detail: emptyReps.map((r) => r.name).slice(0, 5).join(', ') || 'Nenhum.' })
    const emptyGroups = db.groups.filter((g) => !g.members || g.members < 1)
    checks.push({ id: 'empty-groups', label: 'Grupos sem membros', count: emptyGroups.length, severity: emptyGroups.length ? 'warn' : 'ok', detail: emptyGroups.map((g) => g.name).slice(0, 5).join(', ') || 'Nenhum.' })
    const total = checks.length
    const healthy = checks.filter((c) => c.severity === 'ok').length
    return { checks, total, healthy, score: Math.round((healthy / total) * 100) }
  }, [db])

  const handleImportFile = async (file?: File) => {
    if (!file) return
    try {
      const text = await file.text()
      const parsed = JSON.parse(text) as { songs?: unknown[]; repertoires?: unknown[]; groups?: unknown[] }
      setImportPreview({ raw: text, counts: { songs: parsed.songs?.length || 0, repertoires: parsed.repertoires?.length || 0, groups: parsed.groups?.length || 0 } })
      toast('info', 'Arquivo lido. Revise a prévia antes de aplicar.')
    } catch (e) { toast('error', `Arquivo inválido: ${(e as Error).message}`) }
    if (importRef.current) importRef.current.value = ''
  }

  const applyImport = () => {
    if (!importPreview) return
    try {
      if (importDryRun) {
        toast('info', `Simulação: ${importPreview.counts.songs} cifras, ${importPreview.counts.repertoires} repertórios, ${importPreview.counts.groups} grupos (nada aplicado).`)
        log('Importação (simulação)', `${importPreview.counts.songs} cifras`)
      } else {
        store.importJson(importPreview.raw.includes('"songs"') ? importPreview.raw : JSON.stringify(JSON.parse(importPreview.raw).data || JSON.parse(importPreview.raw)))
        log('Importação aplicada', `${importPreview.counts.songs} cifras`)
        toast('success', 'Importação aplicada.')
        setImportPreview(null)
      }
    } catch (e) { toast('error', (e as Error).message) }
  }

  const exportCsv = (kind: 'songs' | 'repertoires') => {
    let csv = ''
    if (kind === 'songs') {
      csv = 'id,titulo,artista,tom,genero,bpm,tipo,status\n' + db.songs.map((s) => [s.id, `"${s.title.replace(/"/g, '""')}"`, `"${s.artist.replace(/"/g, '""')}"`, s.key, s.genre, s.bpm || '', s.type, s.status].join(',')).join('\n')
    } else {
      csv = 'id,nome,categoria,local,data,musicas\n' + db.repertoires.map((r) => [r.id, `"${r.name.replace(/"/g, '""')}"`, r.category, `"${r.location.replace(/"/g, '""')}"`, r.eventDate, r.songs.length].join(',')).join('\n')
    }
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = `${kind}-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(url)
    log('Exportação CSV', kind)
    toast('success', `CSV de ${kind} exportado.`)
  }

  const copyStats = () => {
    const text = `MRQ Cifras — Estatísticas\nCifras: ${db.songs.length}\nRepertórios: ${db.repertoires.length}\nGrupos: ${db.groups.length}\nNotas: ${db.notes.length}\nComentários: ${db.comments.length}\nArtistas únicos: ${topArtists.length}\nTons únicos: ${topKeys.length}\nArmazenamento: ${usedMB.toFixed(2)} MB`
    navigator.clipboard?.writeText(text).then(() => { toast('success', 'Estatísticas copiadas.'); setCsvCopied(true); setTimeout(() => setCsvCopied(false), 2000) }).catch(() => toast('error', 'Não foi possível copiar.'))
  }

  const exportAudit = () => {
    const raw = localStorage.getItem('mrqCifrasAdminAudit') || '[]'
    const blob = new Blob([raw], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = `auditoria-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(url)
    toast('success', 'Auditoria exportada.')
  }

  const clearAudit = () => {
    setShowConfirm({ title: 'Limpar auditoria?', body: 'Todo o histórico de ações do admin será apagado.', action: () => { localStorage.removeItem('mrqCifrasAdminAudit'); log('Auditoria limpa'); toast('info', 'Auditoria limpa.') } })
  }

  const runMaintenance = (fn: () => void, label: string) => {
    try { fn(); log(label) } catch (e) { toast('error', (e as Error).message) }
  }

  const currentContentList = contentTab === 'songs' ? songsSorted : contentTab === 'repertoires' ? repsSorted : contentTab === 'groups' ? groupsSorted : contentTab === 'notes' ? notesSorted : commentsSorted

  const visibleTabs = TABS.filter((t) => can(TAB_PERMISSION[t.id] || 'admin.access'))

  if (!can('admin.access')) return <Card className="p-8 text-center">
    <Shield size={32} className="mx-auto text-muted" />
    <h1 className="mt-3 text-lg font-bold">Acesso restrito</h1>
    <p className="mt-1 text-sm text-muted">Seu papel ({roleLabel(session)}) não permite abrir a administração.</p>
    <Link to="/login" className="btn-primary mt-4 inline-flex">Entrar com outra conta</Link>
  </Card>

  return (
    <div className="space-y-5">
      <PageTitle title="Administração" subtitle="Gerencie dados, usuários, integridade e diagnóstico do dispositivo. Tudo roda localmente." actions={
        <div className="flex flex-wrap gap-2">
          <Button onClick={backupAll}><Download size={15} /> Backup</Button>
          <Button onClick={() => fileRef.current?.click()}><Upload size={15} /> Restaurar</Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" aria-label="Restaurar backup" onChange={(e) => restoreBackup(e.target.files?.[0])} />
        </div>
      } />
      {storageError && <div role="alert" className="mb-3 rounded-md border border-danger bg-surface p-3 text-sm text-danger">{storageError}</div>}

      <Tabs value={tab} onChange={(v) => setTab(v as TabId)} tabs={visibleTabs} />

      {/* ============ VISÃO GERAL ============ */}
      {tab === 'overview' && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi icon={Music2} value={db.songs.length} label="Cifras" hint={`${topArtists.length} artistas únicos`} tone="emerald" />
            <Kpi icon={ListMusic} value={db.repertoires.length} label="Repertórios" hint={`${db.repertoires.reduce((a, r) => a + r.songs.length, 0)} músicas vinculadas`} tone="sky" />
            <Kpi icon={Users} value={db.groups.length} label="Grupos" hint={`${db.groups.reduce((a, g) => a + (g.members || 0), 0)} membros`} tone="amber" />
            <Kpi icon={MessageSquare} value={db.notes.length + db.comments.length} label="Notas + Comentários" hint={`${db.notes.length} notas · ${db.comments.length} comentários`} tone="rose" />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Section title="Armazenamento" hint={`${usedMB.toFixed(2)} MB de 5.00 MB usados`} actions={<Button size="sm" onClick={backupAll}><Download size={13} /> Backup</Button>}>
              <div className="mb-2 flex justify-between text-xs"><span className="text-muted">Uso</span><span className="font-semibold tabular-nums">{usedPct.toFixed(0)}%</span></div>
              <Bar value={usedMB} max={5} color={usedPct > 80 ? 'bg-danger' : usedPct > 60 ? 'bg-amber-500' : 'bg-accent'} />
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-md bg-surface-2 p-2"><span className="text-muted">Cifras</span><div className="font-semibold">{db.songs.length}</div></div>
                <div className="rounded-md bg-surface-2 p-2"><span className="text-muted">Repertórios</span><div className="font-semibold">{db.repertoires.length}</div></div>
                <div className="rounded-md bg-surface-2 p-2"><span className="text-muted">Grupos</span><div className="font-semibold">{db.groups.length}</div></div>
                <div className="rounded-md bg-surface-2 p-2"><span className="text-muted">Pendências</span><div className="font-semibold">{store.pendingOps().length}</div></div>
              </div>
            </Section>

            <Section title="Sincronização" hint="Status atual do sync com o Supabase" actions={<Button size="sm" onClick={doSync} disabled={syncing}><RefreshCw size={13} className={syncing ? 'animate-spin' : ''} /> Sincronizar</Button>}>
              <div className="mb-3 flex items-center gap-2"><CloudBadge /><span className="text-xs text-muted">Supabase: {isCloudConfigured() ? 'configurado' : 'não configurado'}</span></div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="ghost" onClick={clearPending}><X size={13} /> Limpar fila</Button>
                <Button size="sm" variant="ghost" onClick={resetStorageError}><RefreshCw size={13} /> Limpar aviso</Button>
                <Button size="sm" variant="ghost" onClick={connectDb} disabled={importing}><Database size={13} /> Conectar base real</Button>
              </div>
              <p className="mt-2 text-[11px] text-muted">Base real: {importedApplied() ? 'conectada' : 'não conectada'}.</p>
            </Section>

            <Section title="Ações rápidas" hint="Atalhos para tarefas comuns">
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Limpar órfãos', icon: Wand2, fn: cleanupOrphans },
                  { label: 'Deduplicar', icon: Filter, fn: dedupeSongs },
                  { label: 'Normalizar tons', icon: Key, fn: normalizeKeys },
                  { label: 'Reindexar', icon: RefreshCw, fn: reindex },
                  { label: 'Dados de demonstração', icon: Sparkles, fn: seedDemo },
                  { label: 'Limpar cache', icon: HardDrive, fn: clearCache },
                ].map(({ label, icon: Icon, fn }) => (
                  <Button key={label} size="sm" variant="ghost" onClick={() => runMaintenance(fn, label)} className="justify-start">
                    <Icon size={13} /> {label}
                  </Button>
                ))}
              </div>
            </Section>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Atividade recente" hint="Últimas alterações no acervo">
              {recentActivity.length ? (
                <div className="space-y-1.5">
                  {recentActivity.map((a) => (
                    <div key={a.kind + a.id} className="flex items-center gap-2 rounded-md bg-surface-2 px-2.5 py-1.5 text-xs">
                      <span className="shrink-0 rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-semibold text-accent">{a.kind}</span>
                      <span className="min-w-0 flex-1 truncate text-text">{a.title}</span>
                      <span className="shrink-0 text-[10px] text-muted">{new Date(a.at).toLocaleDateString('pt-BR')}</span>
                    </div>
                  ))}
                </div>
              ) : <EmptyState icon={<Activity size={18} />} title="Sem atividade" body="Altere cifras ou repertórios para ver a atividade aqui." />}
            </Section>

            <Section title="Principais artistas" hint="Distribuição por artista">
              {topArtists.length ? (
                <div className="space-y-1.5">
                  {topArtists.map(([name, count]) => (
                    <div key={name} className="flex items-center gap-2 text-xs">
                      <span className="w-32 shrink-0 truncate text-text">{name}</span>
                      <div className="flex-1"><Bar value={count} max={topArtists[0][1]} color="bg-sky-500" /></div>
                      <span className="w-8 shrink-0 text-right tabular-nums text-muted">{count}</span>
                    </div>
                  ))}
                </div>
              ) : <EmptyState icon={<Music2 size={18} />} title="Sem cifras" body="Cadastre cifras para ver estatísticas." />}
            </Section>
          </div>

          <Section title="Distribuição de tons" hint="Quantidade de cifras por tom">
            <div className="flex flex-wrap gap-1.5">
              {topKeys.map(([key, count]) => (
                <div key={key} className="flex items-center gap-1.5 rounded-md bg-surface-2 px-2.5 py-1.5 text-xs">
                  <span className="font-semibold text-accent">{key}</span>
                  <span className="tabular-nums text-muted">{count}</span>
                </div>
              ))}
              {!topKeys.length && <p className="text-xs text-muted">Sem dados.</p>}
            </div>
          </Section>
        </div>
      )}

      {/* ============ RELATÓRIOS ============ */}
      {tab === 'analytics' && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi icon={Music2} value={db.songs.length} label="Cifras" tone="emerald" />
            <Kpi icon={ListMusic} value={db.repertoires.length} label="Repertórios" tone="sky" />
            <Kpi icon={Users} value={new Set(db.songs.map((s) => s.artist?.trim()).filter(Boolean)).size} label="Artistas únicos" tone="amber" />
            <Kpi icon={Key} value={new Set(db.songs.map((s) => s.key)).size} label="Tons únicos" tone="rose" />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Principais artistas" hint="Ranking por quantidade de cifras" actions={<Button size="sm" variant="ghost" onClick={copyStats}><Clipboard size={13} /> Copiar estatísticas</Button>}>
              {topArtists.length ? (
                <div className="space-y-1.5">
                  {topArtists.map(([name, count], i) => (
                    <div key={name} className="flex items-center gap-2 text-xs">
                      <span className="w-6 shrink-0 text-right tabular-nums text-muted">{i + 1}</span>
                      <span className="w-40 shrink-0 truncate text-text">{name}</span>
                      <div className="flex-1"><Bar value={count} max={topArtists[0][1]} color="bg-sky-500" /></div>
                      <span className="w-8 shrink-0 text-right tabular-nums text-muted">{count}</span>
                    </div>
                  ))}
                </div>
              ) : <EmptyState icon={<Music2 size={18} />} title="Sem dados" body="Cadastre cifras para ver o ranking." />}
            </Section>

            <Section title="Gêneros" hint="Distribuição por gênero">
              {topGenres.length ? (
                <div className="space-y-1.5">
                  {topGenres.map(([name, count]) => (
                    <div key={name} className="flex items-center gap-2 text-xs">
                      <span className="w-32 shrink-0 truncate text-text">{name}</span>
                      <div className="flex-1"><Bar value={count} max={topGenres[0][1]} color="bg-purple-500" /></div>
                      <span className="w-8 shrink-0 text-right tabular-nums text-muted">{count}</span>
                    </div>
                  ))}
                </div>
              ) : <EmptyState icon={<Music2 size={18} />} title="Sem dados" body="Sem gêneros cadastrados." />}
            </Section>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Distribuição de BPM" hint="Faixas de andamento">
              <div className="space-y-1.5">
                {bpmBuckets.map(([bucket, count]) => (
                  <div key={bucket} className="flex items-center gap-2 text-xs">
                    <span className="w-20 shrink-0 text-text">{bucket}</span>
                    <div className="flex-1"><Bar value={count} max={Math.max(...bpmBuckets.map((b) => b[1]), 1)} color="bg-amber-500" /></div>
                    <span className="w-8 shrink-0 text-right tabular-nums text-muted">{count}</span>
                  </div>
                ))}
              </div>
            </Section>

            <Section title="Mais tocadas" hint="Por contagem de execuções">
              {topPlayed.some((s) => (s.playCount || 0) > 0) ? (
                <div className="space-y-1.5">
                  {topPlayed.filter((s) => (s.playCount || 0) > 0).map((s) => (
                    <div key={s.id} className="flex items-center gap-2 text-xs">
                      <span className="min-w-0 flex-1 truncate text-text">{s.title}</span>
                      <span className="shrink-0 rounded bg-surface-2 px-1.5 py-0.5 tabular-nums text-muted">{s.playCount}×</span>
                    </div>
                  ))}
                </div>
              ) : <EmptyState icon={<Play size={18} />} title="Sem execuções" body="Toque cifras no visualizador para registrar." />}
            </Section>
          </div>

          <Section title="Últimas cifras adicionadas" hint="10 mais recentes por data de criação">
            {db.songs.length ? (
              <div className="space-y-1">
                {[...db.songs].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 10).map((s) => (
                  <div key={s.id} className="flex items-center gap-2 text-xs">
                    <span className="min-w-0 flex-1 truncate text-text">{s.title}</span>
                    <span className="shrink-0 text-muted">{s.artist || '—'}</span>
                    <span className="shrink-0 text-[10px] text-muted">{new Date(s.createdAt).toLocaleDateString('pt-BR')}</span>
                  </div>
                ))}
              </div>
            ) : <EmptyState icon={<Music2 size={18} />} title="Sem cifras" body="Cadastre cifras para ver o histórico." />}
          </Section>

          <Section title="Tamanho por entidade (estimado)" hint="Contribuição ao armazenamento total">
            <div className="space-y-1.5 text-xs">
              {[
                { label: 'Cifras', value: new TextEncoder().encode(JSON.stringify(db.songs)).length, color: 'bg-emerald-500' },
                { label: 'Repertórios', value: new TextEncoder().encode(JSON.stringify(db.repertoires)).length, color: 'bg-sky-500' },
                { label: 'Grupos', value: new TextEncoder().encode(JSON.stringify(db.groups)).length, color: 'bg-amber-500' },
                { label: 'Notas', value: new TextEncoder().encode(JSON.stringify(db.notes)).length, color: 'bg-purple-500' },
                { label: 'Comentários', value: new TextEncoder().encode(JSON.stringify(db.comments)).length, color: 'bg-rose-500' },
              ].map((e) => (
                <div key={e.label} className="flex items-center gap-2">
                  <span className="w-24 shrink-0 text-text">{e.label}</span>
                  <div className="flex-1"><Bar value={e.value} max={store.usedBytes()} color={e.color} /></div>
                  <span className="w-16 shrink-0 text-right tabular-nums text-muted">{(e.value / 1024).toFixed(1)} KB</span>
                </div>
              ))}
            </div>
          </Section>
        </div>
      )}

      {/* ============ USUÁRIOS ============ */}
      {tab === 'users' && (
        <div className="space-y-4">
          <Section title="Perfil ativo" hint="Dados do músico que usa este dispositivo" actions={
            <Button size="sm" variant={editingUser ? 'primary' : 'secondary'} onClick={() => { if (editingUser) saveUser(); else setEditingUser(true) }}>
              {editingUser ? <><Save size={13} /> Salvar</> : <><Settings size={13} /> Editar</>}
            </Button>
          }>
            {!editingUser ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ['Nome', db.user.name], ['E-mail', db.user.email], ['Papel', db.user.role],
                  ['Telefone', db.user.phone || '—'], ['Cidade', db.user.city || '—'],
                  ['Igreja', db.user.church || '—'], ['Instrumento', db.user.instrument || '—'],
                  ['Experiência', db.user.experience || '—'],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-md bg-surface-2 p-2.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-muted">{k}</div>
                    <div className="mt-0.5 text-sm text-text">{v}</div>
                  </div>
                ))}
                {db.user.bio && <div className="sm:col-span-2 rounded-md bg-surface-2 p-2.5"><div className="text-[10px] font-semibold uppercase tracking-wide text-muted">Biografia</div><div className="mt-0.5 text-sm text-text">{db.user.bio}</div></div>}
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Nome" value={userDraft.name} onChange={(e) => setUserDraft({ ...userDraft, name: e.target.value })} />
                <Field label="E-mail" value={userDraft.email} onChange={(e) => setUserDraft({ ...userDraft, email: e.target.value })} />
                <Field label="Telefone" value={userDraft.phone || ''} onChange={(e) => setUserDraft({ ...userDraft, phone: e.target.value })} />
                <Field label="Cidade" value={userDraft.city || ''} onChange={(e) => setUserDraft({ ...userDraft, city: e.target.value })} />
                <Field label="Igreja" value={userDraft.church || ''} onChange={(e) => setUserDraft({ ...userDraft, church: e.target.value })} />
                <Select label="Instrumento" value={userDraft.instrument || 'guitar'} onChange={(e) => setUserDraft({ ...userDraft, instrument: e.target.value })}>
                  <option value="guitar">Violão / Guitarra</option><option value="keys">Teclado</option><option value="bass">Baixo</option><option value="drums">Bateria</option><option value="vocal">Vocal</option>
                </Select>
                <Select label="Papel" value={userDraft.role} onChange={(e) => setUserDraft({ ...userDraft, role: e.target.value })}>
                  <option value="user">Usuário</option><option value="admin">Administrador</option><option value="leader">Líder</option>
                </Select>
                <Field label="Experiência" value={userDraft.experience || ''} onChange={(e) => setUserDraft({ ...userDraft, experience: e.target.value })} />
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-muted">Biografia</label>
                  <Textarea value={userDraft.bio || ''} onChange={(e) => setUserDraft({ ...userDraft, bio: e.target.value })} rows={3} />
                </div>
              </div>
            )}
          </Section>

          <Section title="Usuários adicionais" hint="Contas locais cadastradas neste dispositivo" actions={
            <div className="flex gap-2">
              <Field placeholder="Nome" value={newUserName} onChange={(e) => setNewUserName(e.target.value)} />
              <Field placeholder="E-mail" value={newUserEmail} onChange={(e) => setNewUserEmail(e.target.value)} />
              <Button size="sm" onClick={addUser}><Plus size={13} /> Adicionar</Button>
            </div>
          }>
            {extraUsers.length ? (
              <div className="space-y-1.5">
                {extraUsers.map((u) => (
                  <div key={u.id} className="flex items-center gap-2 rounded-md bg-surface-2 px-3 py-2 text-sm">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/10 text-xs font-bold text-accent">{(u.name || '?').slice(0, 2).toUpperCase()}</div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-text">{u.name}</div>
                      <div className="truncate text-[11px] text-muted">{u.email} · {u.role || 'user'}</div>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => removeUser(u.id, u.name)}><Trash2 size={13} /></Button>
                  </div>
                ))}
              </div>
            ) : <EmptyState icon={<Users size={18} />} title="Nenhum usuário adicional" body="Adicione contas locais para gerenciar permissões." />}
          </Section>

          <Section title="Recursos" hint="Recursos ativados nas preferências">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(settings).filter(([, v]) => typeof v === 'boolean').slice(0, 18).map(([k, v]) => (
                <div key={k} className="flex items-center justify-between rounded-md bg-surface-2 px-2.5 py-1.5 text-xs">
                  <span className="truncate text-text">{k}</span>
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${v ? 'bg-emerald-500/15 text-emerald-300' : 'bg-surface text-muted'}`}>{v ? 'ativo' : 'inativo'}</span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-muted">Edite em Configurações. Flags lidas via isFeatureEnabled.</p>
          </Section>
        </div>
      )}

      {/* ============ CONTEÚDO ============ */}
      {tab === 'content' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(['songs', 'repertoires', 'groups', 'notes', 'comments'] as const).map((t) => (
              <button key={t} onClick={() => { setContentTab(t); clearSelection() }} className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${contentTab === t ? 'bg-accent text-on-accent' : 'bg-surface-2 text-muted hover:text-text'}`}>
                {t === 'songs' ? `Cifras (${db.songs.length})` : t === 'repertoires' ? `Repertórios (${db.repertoires.length})` : t === 'groups' ? `Grupos (${db.groups.length})` : t === 'notes' ? `Notas (${db.notes.length})` : `Comentários (${db.comments.length})`}
              </button>
            ))}
            <div className="ml-auto flex items-center gap-2">
              <Field placeholder="Buscar..." value={query} onChange={(e) => setQuery(e.target.value)} />
              <Select value={sort} onChange={(e) => setSort(e.target.value as 'name' | 'date' | 'size')}>
                <option value="date">Data</option><option value="name">Nome</option><option value="size">Tamanho</option>
              </Select>
            </div>
          </div>

          {selected.size > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-accent/30 bg-accent/5 px-3 py-2 text-xs">
              <span className="font-semibold text-accent">{selected.size} selecionado(s)</span>
              <Button size="sm" variant="ghost" onClick={clearSelection}>Limpar</Button>
              {contentTab === 'songs' && <>
                <Button size="sm" onClick={exportSelectedSongs}><Download size={12} /> Exportar</Button>
                <Button size="sm" variant="danger" onClick={bulkDeleteSongs}><Trash2 size={12} /> Excluir</Button>
              </>}
              {contentTab === 'repertoires' && <Button size="sm" variant="danger" onClick={bulkDeleteReps}><Trash2 size={12} /> Excluir</Button>}
              {contentTab === 'groups' && <Button size="sm" variant="danger" onClick={bulkDeleteGroups}><Trash2 size={12} /> Excluir</Button>}
            </div>
          )}

          <Card className="divide-y divide-border">
            {contentTab === 'songs' && (
              <>
                <div className="flex items-center gap-2 px-3 py-2 text-xs">
                  <input type="checkbox" aria-label="Selecionar todos" checked={selected.size === songsSorted.length && songsSorted.length > 0} onChange={() => selected.size === songsSorted.length ? clearSelection() : selectAll(songsSorted.map((s) => s.id))} />
                  <span className="text-muted">{songsSorted.length} cifras</span>
                </div>
                {songsSorted.map((s) => (
                  <div key={s.id} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-surface-2">
                    <input type="checkbox" aria-label={`Selecionar ${s.title}`} checked={selected.has(s.id)} onChange={() => toggleSelect(s.id)} />
                    <div className="min-w-0 flex-1">
                      <Link to={`/song?id=${s.id}`} className="font-medium text-text hover:text-accent">{s.title}</Link>
                      <div className="text-[11px] text-muted">{s.artist || 'Sem artista'} · Tom {s.key} · {s.genre || '—'} · {s.type}</div>
                    </div>
                    <span className="shrink-0 text-[10px] text-muted">{s.content?.length || 0} ch</span>
                    <Button size="sm" variant="ghost" onClick={() => { setShowConfirm({ title: `Excluir "${s.title}"?`, body: 'Esta ação não pode ser desfeita.', action: () => { store.deleteSong(s.id); log('Cifra excluída', s.title); toast('success', 'Cifra excluída.') } }) }}><Trash2 size={12} /></Button>
                  </div>
                ))}
                {!songsSorted.length && <p className="p-6 text-center text-sm text-muted">Nenhuma cifra encontrada.</p>}
              </>
            )}
            {contentTab === 'repertoires' && (
              <>
                <div className="flex items-center gap-2 px-3 py-2 text-xs">
                  <input type="checkbox" aria-label="Selecionar todos" checked={selected.size === repsSorted.length && repsSorted.length > 0} onChange={() => selected.size === repsSorted.length ? clearSelection() : selectAll(repsSorted.map((r) => r.id))} />
                  <span className="text-muted">{repsSorted.length} repertórios</span>
                </div>
                {repsSorted.map((r) => (
                  <div key={r.id} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-surface-2">
                    <input type="checkbox" aria-label={`Selecionar ${r.name}`} checked={selected.has(r.id)} onChange={() => toggleSelect(r.id)} />
                    <div className="min-w-0 flex-1">
                      <Link to={`/repertoire?id=${r.id}`} className="font-medium text-text hover:text-accent">{r.name}</Link>
                      <div className="text-[11px] text-muted">{r.category || 'Geral'} · {r.songs.length} música(s) · {r.location || 'Sem local'}</div>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => { setShowConfirm({ title: `Excluir "${r.name}"?`, body: 'Esta ação não pode ser desfeita.', action: () => { store.deleteRepertoire(r.id); log('Repertório excluído', r.name); toast('success', 'Repertório excluído.') } }) }}><Trash2 size={12} /></Button>
                  </div>
                ))}
                {!repsSorted.length && <p className="p-6 text-center text-sm text-muted">Nenhum repertório encontrado.</p>}
              </>
            )}
            {contentTab === 'groups' && (
              <>
                <div className="flex items-center gap-2 px-3 py-2 text-xs">
                  <input type="checkbox" aria-label="Selecionar todos" checked={selected.size === groupsSorted.length && groupsSorted.length > 0} onChange={() => selected.size === groupsSorted.length ? clearSelection() : selectAll(groupsSorted.map((g) => g.id))} />
                  <span className="text-muted">{groupsSorted.length} grupos</span>
                </div>
                {groupsSorted.map((g) => (
                  <div key={g.id} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-surface-2">
                    <input type="checkbox" aria-label={`Selecionar ${g.name}`} checked={selected.has(g.id)} onChange={() => toggleSelect(g.id)} />
                    <div className="min-w-0 flex-1">
                      <span className="font-medium text-text">{g.name}</span>
                      <div className="text-[11px] text-muted">{g.status} · {g.members} membros · {g.description || '—'}</div>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => { setShowConfirm({ title: `Excluir "${g.name}"?`, body: 'Esta ação não pode ser desfeita.', action: () => { store.patch((d) => { d.groups = d.groups.filter((x) => x.id !== g.id) }); log('Grupo excluído', g.name); toast('success', 'Grupo excluído.') } }) }}><Trash2 size={12} /></Button>
                  </div>
                ))}
                {!groupsSorted.length && <p className="p-6 text-center text-sm text-muted">Nenhum grupo encontrado.</p>}
              </>
            )}
            {contentTab === 'notes' && notesSorted.map((n) => (
              <div key={n.id} className="px-3 py-2 text-sm hover:bg-surface-2">
                <div className="text-[11px] text-muted">Cifra: {db.songs.find((s) => s.id === n.songId)?.title || n.songId}</div>
                <p className="mt-0.5 line-clamp-2 text-text">{n.body}</p>
              </div>
            ))}
            {contentTab === 'comments' && commentsSorted.map((c) => (
              <div key={c.id} className="px-3 py-2 text-sm hover:bg-surface-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-text">{c.author}</span>
                  <span className="text-[10px] text-muted">{new Date(c.createdAt).toLocaleDateString('pt-BR')}</span>
                </div>
                <div className="text-[11px] text-muted">Cifra: {db.songs.find((s) => s.id === c.songId)?.title || c.songId}</div>
                <p className="mt-0.5 line-clamp-2 text-text">{c.body}</p>
              </div>
            ))}
            {contentTab === 'notes' && !notesSorted.length && <p className="p-6 text-center text-sm text-muted">Nenhuma nota.</p>}
            {contentTab === 'comments' && !commentsSorted.length && <p className="p-6 text-center text-sm text-muted">Nenhum comentário.</p>}
          </Card>
        </div>
      )}

      {/* ============ IMPORTAR/EXPORTAR ============ */}
      {tab === 'importexport' && (
        <div className="space-y-4">
          <Section title="Importar dados" hint="Cole ou selecione um arquivo JSON para pré-visualizar antes de aplicar">
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => importRef.current?.click()}><Upload size={15} /> Selecionar arquivo</Button>
              <input ref={importRef} type="file" accept="application/json,.json" className="hidden" aria-label="Selecionar arquivo para importar" onChange={(e) => handleImportFile(e.target.files?.[0])} />
              <label className="flex items-center gap-2 text-xs text-muted">
                <input type="checkbox" checked={importDryRun} onChange={(e) => setImportDryRun(e.target.checked)} /> Simulação (não aplicar)
              </label>
            </div>
            {importPreview && (
              <div className="mt-3 rounded-md border border-border bg-surface-2 p-3 text-sm">
                <div className="mb-2 font-semibold text-text">Prévia</div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded bg-surface p-2"><div className="text-muted">Cifras</div><div className="text-lg font-bold">{importPreview.counts.songs}</div></div>
                  <div className="rounded bg-surface p-2"><div className="text-muted">Repertórios</div><div className="text-lg font-bold">{importPreview.counts.repertoires}</div></div>
                  <div className="rounded bg-surface p-2"><div className="text-muted">Grupos</div><div className="text-lg font-bold">{importPreview.counts.groups}</div></div>
                </div>
                <div className="mt-3 flex gap-2">
                  <Button variant="primary" onClick={applyImport}>{importDryRun ? 'Simular' : 'Aplicar'}</Button>
                  <Button variant="ghost" onClick={() => setImportPreview(null)}><X size={13} /> Cancelar</Button>
                </div>
              </div>
            )}
          </Section>

          <Section title="Exportar dados" hint="Baixe o acervo em diferentes formatos">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <Button onClick={backupAll}><Download size={13} /> Backup completo (JSON)</Button>
              <Button onClick={() => exportCsv('songs')}><FileSpreadsheet size={13} /> Cifras (CSV)</Button>
              <Button onClick={() => exportCsv('repertoires')}><FileSpreadsheet size={13} /> Repertórios (CSV)</Button>
              <Button onClick={() => { const b = new Blob([store.exportJson()], { type: 'application/json' }); const u = URL.createObjectURL(b); const a = document.createElement('a'); a.href = u; a.download = 'acervo.json'; a.click(); URL.revokeObjectURL(u); log('Exportação JSON'); toast('success', 'Exportado.') }}><FileJson size={13} /> Acervo (JSON)</Button>
              <Button onClick={() => { navigator.clipboard?.writeText(store.exportJson()).then(() => toast('success', 'Copiado para a área de transferência.')) }}><Clipboard size={13} /> Copiar JSON</Button>
              <Button onClick={() => exportSelectedSongs()} disabled={!selected.size}><Download size={13} /> Seleção (JSON)</Button>
            </div>
          </Section>

          <Section title="Conectar base real" hint="Importa as 233 cifras do backup para este dispositivo">
            <div className="flex items-center gap-3">
              <Button onClick={connectDb} disabled={importing}><Database size={13} /> {importing ? 'Conectando...' : 'Conectar agora'}</Button>
              <span className="text-xs text-muted">Status: {importedApplied() ? 'conectada' : 'não conectada'}</span>
            </div>
          </Section>

          <Section title="Template de importação" hint="Estrutura mínima aceita">
            <pre className="overflow-auto rounded-md bg-surface-2 p-3 text-[11px] text-muted">{`{\n  "songs": [{ "id": "1", "title": "...", "artist": "...", "key": "C", "content": "[Verso]\\n  C G" }],\n  "repertoires": [], "groups": [], "notes": [], "comments": [],\n  "zoomLocked": true, "user": { "name": "Músico", "email": "m@x", "role": "user" },\n  "pending": [], "sync": {}\n}`}</pre>
          </Section>
        </div>
      )}

      {/* ============ BANCO DE DADOS ============ */}
      {tab === 'database' && (
        <div className="space-y-4">
          <Section title="Uso de armazenamento" hint={`${usedMB.toFixed(2)} MB de 5.00 MB`}>
            <div className="mb-2 flex justify-between text-xs"><span className="text-muted">Uso</span><span className="font-semibold tabular-nums">{usedPct.toFixed(0)}%</span></div>
            <Bar value={usedMB} max={5} color={usedPct > 80 ? 'bg-danger' : usedPct > 60 ? 'bg-amber-500' : 'bg-accent'} />
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              {[
                { l: 'Cifras', v: db.songs.length }, { l: 'Repertórios', v: db.repertoires.length },
                { l: 'Grupos', v: db.groups.length }, { l: 'Notas', v: db.notes.length },
              ].map((x) => <div key={x.l} className="rounded-md bg-surface-2 p-2"><div className="text-muted">{x.l}</div><div className="font-semibold">{x.v}</div></div>)}
            </div>
          </Section>

          <Section title="Backup e restauração" hint="Exporte ou importe o acervo completo">
            <div className="flex flex-wrap gap-2">
              <Button onClick={backupAll}><Download size={13} /> Salvar backup</Button>
              <Button onClick={() => backupRef.current?.click()}><Upload size={13} /> Restaurar backup</Button>
              <input ref={backupRef} type="file" accept="application/json,.json" className="hidden" aria-label="Selecionar backup" onChange={(e) => restoreBackup(e.target.files?.[0])} />
            </div>
          </Section>

          <Section title="Zona de perigo" hint="Ações irreversíveis">
            <div className="flex flex-wrap gap-2">
              <Button variant="danger" onClick={clearAll}><Trash2 size={13} /> Reiniciar tudo</Button>
              <Button variant="danger" onClick={() => setShowConfirm({ title: 'Apagar todas as cifras?', body: 'Remove todas as cifras, mantendo repertórios (que ficarão vazios).', action: () => { store.patch((d) => { d.songs = [] }); log('Todas as cifras removidas'); toast('success', 'Cifras removidas.') } })}><Trash2 size={13} /> Apagar cifras</Button>
              <Button variant="danger" onClick={() => setShowConfirm({ title: 'Apagar todos os repertórios?', body: 'Remove todos os repertórios.', action: () => { store.patch((d) => { d.repertoires = [] }); log('Todos os repertórios removidos'); toast('success', 'Repertórios removidos.') } })}><Trash2 size={13} /> Apagar repertórios</Button>
            </div>
          </Section>
        </div>
      )}

      {/* ============ SUPABASE ============ */}
      {tab === 'cloud' && <CloudPanel onLog={log} />}

      {/* ============ SAÚDE DOS DADOS ============ */}
      {tab === 'health' && (
        <div className="space-y-4">
          <Section title="Verificação de integridade" hint="Execute para detectar problemas no acervo" actions={
            <Button onClick={runHealth}><Activity size={13} /> Executar verificação</Button>
          }>
            {!healthRan ? (
              <p className="text-sm text-muted">Clique em "Executar verificação" para analisar o acervo.</p>
            ) : (
              <>
                <div className="mb-3 flex items-center gap-3">
                  <div className="text-2xl font-bold tabular-nums text-text">{healthChecks.score}%</div>
                  <div className="text-xs text-muted">{healthChecks.healthy} de {healthChecks.total} verificações OK</div>
                </div>
                <div className="space-y-1.5">
                  {healthChecks.checks.map((c) => (
                    <div key={c.id} className="flex items-center gap-2 rounded-md bg-surface-2 px-3 py-2 text-xs">
                      {c.severity === 'ok' ? <CheckCircle2 size={14} className="text-emerald-300" /> : c.severity === 'warn' ? <AlertTriangle size={14} className="text-amber-300" /> : <AlertTriangle size={14} className="text-danger" />}
                      <span className="flex-1 text-text">{c.label}</span>
                      <span className="tabular-nums text-muted">{c.count}</span>
                      {c.fix && c.count > 0 && <Button size="sm" variant="ghost" onClick={() => { c.fix!(); runHealth() }}><Wand2 size={12} /> Corrigir</Button>}
                    </div>
                  ))}
                </div>
                <div className="mt-3 space-y-1 text-[11px] text-muted">
                  {healthChecks.checks.filter((c) => c.count > 0).map((c) => (
                    <div key={c.id}><strong className="text-text">{c.label}:</strong> {c.detail}</div>
                  ))}
                </div>
              </>
            )}
          </Section>

          <Section title="Reparos rápidos" hint="Ações de manutenção seguras">
            <div className="grid gap-2 sm:grid-cols-2">
              <Button variant="ghost" onClick={() => runMaintenance(cleanupOrphans, 'Limpeza de órfãos')}><Wand2 size={13} /> Limpar órfãos</Button>
              <Button variant="ghost" onClick={() => runMaintenance(dedupeSongs, 'Deduplicação')}><Filter size={13} /> Deduplicar cifras</Button>
              <Button variant="ghost" onClick={() => runMaintenance(normalizeKeys, 'Normalização de tons')}><Key size={13} /> Normalizar tons</Button>
              <Button variant="ghost" onClick={() => runMaintenance(reindex, 'Reindexação')}><RefreshCw size={13} /> Reindexar acervo</Button>
            </div>
          </Section>
        </div>
      )}

      {/* ============ SISTEMA ============ */}
      {tab === 'system' && (
        <div className="space-y-4">
          <Section title="Sincronização" hint="Status e configuração do sync">
            <div className="flex items-center gap-3">
              <CloudBadge />
              <span className="text-xs text-muted">Supabase: {isCloudConfigured() ? 'configurado' : 'não configurado'}</span>
              <Button size="sm" onClick={doSync} disabled={syncing}><RefreshCw size={13} className={syncing ? 'animate-spin' : ''} /> Sincronizar</Button>
              <Button size="sm" variant="ghost" onClick={clearPending}><X size={13} /> Limpar fila</Button>
            </div>
          </Section>

          <Section title="Preferências (resumo)" hint="Configurações ativas neste dispositivo" actions={<Link to="/settings" className="text-xs font-semibold text-accent hover:underline">Abrir Configurações →</Link>}>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
              {[
                ['Tema', settings.theme], ['Fonte', settings.fontFamily], ['Tom de destaque', settings.accentColor],
                ['Offline', settings.offline ? 'Sim' : 'Não'], ['Auto-sync', settings.autoSync ? 'Sim' : 'Não'],
                ['Metronômo', settings.globalMetronome ? 'Sim' : 'Não'],
              ].map(([k, v]) => (
                <div key={k} className="rounded-md bg-surface-2 p-2"><div className="text-muted">{k}</div><div className="font-semibold text-text">{v}</div></div>
              ))}
            </div>
          </Section>

          <Section title="Diagnóstico do dispositivo" hint="Capacidades do navegador/ambiente">
            <div className="grid gap-2 sm:grid-cols-2 text-xs">
              {[
                ['User agent', navigator.userAgent.slice(0, 60) + '…'],
                ['Online', navigator.onLine ? 'Sim' : 'Não'],
                ['IndexedDB', 'indexedDB' in window ? 'Disponível' : 'Indisponível'],
                ['Web MIDI', 'requestMIDIAccess' in navigator ? 'Disponível' : 'Indisponível'],
                ['Web Audio', 'AudioContext' in window || 'webkitAudioContext' in window ? 'Disponível' : 'Indisponível'],
                ['Service Worker', 'serviceWorker' in navigator ? 'Disponível' : 'Indisponível'],
                ['Clipboard', navigator.clipboard ? 'Disponível' : 'Indisponível'],
                ['Armazenamento', `${usedMB.toFixed(2)} MB usados`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-md bg-surface-2 p-2"><div className="text-muted">{k}</div><div className="font-semibold text-text break-all">{v}</div></div>
              ))}
            </div>
          </Section>

          <Section title="Recursos" hint="Recursos ativados nas preferências">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(settings).filter(([, v]) => typeof v === 'boolean').slice(0, 24).map(([k, v]) => (
                <div key={k} className="flex items-center justify-between rounded-md bg-surface-2 px-2.5 py-1.5 text-xs">
                  <span className="truncate text-text">{k}</span>
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${v ? 'bg-emerald-500/15 text-emerald-300' : 'bg-surface text-muted'}`}>{v ? 'ativo' : 'inativo'}</span>
                </div>
              ))}
            </div>
          </Section>
        </div>
      )}

      {/* ============ MANUTENÇÃO ============ */}
      {tab === 'maintenance' && (
        <div className="space-y-4">
          <Section title="Ferramentas de manutenção" hint="Ações para manter o acervo saudável">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { label: 'Limpar órfãos', icon: Wand2, fn: cleanupOrphans, desc: 'Remove notas/comentários sem cifra' },
                { label: 'Deduplicar cifras', icon: Filter, fn: dedupeSongs, desc: 'Remove duplicatas por título+artista' },
                { label: 'Normalizar tons', icon: Key, fn: normalizeKeys, desc: 'Padroniza grafia dos tons' },
                { label: 'Reindexar acervo', icon: RefreshCw, fn: reindex, desc: 'Reordena por data de criação' },
                { label: 'Restaurar dados de demonstração', icon: Sparkles, fn: seedDemo, desc: 'Volta aos dados de demonstração' },
                { label: 'Limpar cache do navegador', icon: HardDrive, fn: clearCache, desc: 'Remove caches do service worker' },
                { label: 'Limpar aviso de storage', icon: RefreshCw, fn: resetStorageError, desc: 'Remove o alerta de cota' },
                { label: 'Limpar fila de sync', icon: X, fn: clearPending, desc: 'Esvazia operações pendentes' },
              ].map(({ label, icon: Icon, fn, desc }) => (
                <button key={label} onClick={() => runMaintenance(fn, label)} className="flex items-start gap-3 rounded-lg border border-border bg-surface-2 p-3 text-left transition-colors hover:border-accent/40 hover:bg-surface">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent"><Icon size={16} /></div>
                  <div>
                    <div className="text-sm font-semibold text-text">{label}</div>
                    <div className="text-[11px] text-muted">{desc}</div>
                  </div>
                </button>
              ))}
            </div>
          </Section>

          <Section title="Log de manutenção" hint="Últimas ações executadas nesta sessão">
            {maintLog.length ? (
              <div className="max-h-48 space-y-1 overflow-auto">
                {maintLog.map((l, i) => <div key={i} className="rounded bg-surface-2 px-2.5 py-1 text-[11px] text-muted">{l}</div>)}
              </div>
            ) : <p className="text-xs text-muted">Nenhuma ação executada ainda.</p>}
          </Section>

          <Section title="Zona de perigo" hint="Ações irreversíveis">
            <div className="flex flex-wrap gap-2">
              <Button variant="danger" onClick={clearAll}><Trash2 size={13} /> Reiniciar tudo</Button>
              <Button variant="danger" onClick={() => setShowConfirm({ title: 'Apagar todas as cifras?', body: 'Remove todas as cifras.', action: () => { store.patch((d) => { d.songs = [] }); log('Todas as cifras removidas'); toast('success', 'Cifras removidas.') } })}><Trash2 size={13} /> Apagar cifras</Button>
              <Button variant="danger" onClick={() => setShowConfirm({ title: 'Apagar todos os repertórios?', body: 'Remove todos os repertórios.', action: () => { store.patch((d) => { d.repertoires = [] }); log('Todos os repertórios removidos'); toast('success', 'Repertórios removidos.') } })}><Trash2 size={13} /> Apagar repertórios</Button>
              <Button variant="danger" onClick={() => setShowConfirm({ title: 'Apagar todos os grupos?', body: 'Remove todos os grupos.', action: () => { store.patch((d) => { d.groups = [] }); log('Todos os grupos removidos'); toast('success', 'Grupos removidos.') } })}><Trash2 size={13} /> Apagar grupos</Button>
            </div>
          </Section>
        </div>
      )}

      {/* ============ AUDITORIA ============ */}
      {tab === 'audit' && (
        <div className="space-y-4">
          <Section title="Histórico de ações" hint="Registro persistente das ações do admin" actions={
            <div className="flex gap-2">
              <Button size="sm" onClick={exportAudit}><Download size={13} /> Exportar</Button>
              <Button size="sm" variant="danger" onClick={clearAudit}><Trash2 size={13} /> Limpar</Button>
            </div>
          }>
            <Field placeholder="Filtrar por ação ou detalhe..." value={auditFilter} onChange={(e) => setAuditFilter(e.target.value)} />
            <div className="mt-3 max-h-96 space-y-1.5 overflow-auto">
              {auditLog.length ? auditLog.map((e, i) => (
                <div key={i} className="rounded-md bg-surface-2 px-3 py-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-text">{e.action}</span>
                    <span className="text-[10px] text-muted">{new Date(e.at).toLocaleString('pt-BR')}</span>
                  </div>
                  {e.details && <div className="mt-0.5 text-muted">{e.details}</div>}
                </div>
              )) : <p className="py-6 text-center text-sm text-muted">Nenhuma ação registrada.</p>}
            </div>
          </Section>

          <Section title="Estatísticas de uso" hint="Resumo rápido do dispositivo">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
              {[
                ['Cifras', db.songs.length], ['Repertórios', db.repertoires.length], ['Grupos', db.groups.length],
                ['Notas', db.notes.length], ['Comentários', db.comments.length], ['Usuários extras', extraUsers.length],
                ['Armazenamento', `${usedMB.toFixed(2)} MB`], ['Pendências', store.pendingOps().length],
                ['Base real', importedApplied() ? 'Conectada' : 'Não conectada'],
              ].map(([k, v]) => (
                <div key={k} className="rounded-md bg-surface-2 p-2"><div className="text-muted">{k}</div><div className="font-semibold text-text">{v}</div></div>
              ))}
            </div>
            <div className="mt-3">
              <Button size="sm" onClick={copyStats}><Clipboard size={13} /> {csvCopied ? 'Copiado!' : 'Copiar resumo'}</Button>
            </div>
          </Section>
        </div>
      )}

      {tab === 'permissions' && (
        <div className="space-y-4">
          <Section title="Perfil com acesso total" hint="Dono do projeto: sempre Administrador, exibido como Admin Plus">
            <div className="flex flex-wrap items-center gap-3 rounded-md border border-accent/30 bg-accent/5 p-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent/15 font-bold text-accent">MQ</div>
              <div className="min-w-0 flex-1"><div className="font-bold text-text">{OWNER.name}</div><div className="text-xs text-muted">{OWNER.email}</div></div>
              <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-3 py-1 text-xs font-bold text-accent"><Shield size={13} /> Admin Plus · acesso completo</span>
            </div>
            <p className="mt-2 text-[11px] text-muted">O dono mantém todos os privilégios mesmo se a matriz abaixo for alterada. {session ? `Sessão atual: ${session.name} · ${roleLabel(session)}.` : 'Entre com o Google para associar sua identidade.'}</p>
          </Section>

          <Section title="Matriz de privilégios" hint="Marque o que cada papel pode fazer. Administrador pode decidir tudo."
            actions={<div className="flex gap-2">
              <Button size="sm" onClick={() => { const saved = saveGrants(grants); setGrants(saved); logAction('Permissões salvas'); toast('success', 'Privilégios salvos neste dispositivo.') }}><Save size={13} /> Salvar alterações</Button>
              <Button size="sm" variant="secondary" onClick={() => { setGrants(resetGrants()); toast('success', 'Privilégios padrão restaurados.') }}><RotateCcw size={13} /> Restaurar padrões</Button>
            </div>}>
            <div className="overflow-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead><tr className="border-b border-border text-[10px] uppercase tracking-wide text-muted">
                  <th className="py-2 pr-2">Privilégio</th>
                  {ROLES.map((r) => <th key={r.id} className="py-2 pr-2 text-center" title={r.hint}>{r.label}</th>)}
                </tr></thead>
                <tbody>
                  {PERMISSIONS.map((p, i) => <tr key={p.id} data-permission-row className="border-b border-border/60 align-middle transition-colors hover:bg-accent/10 hover:shadow-[inset_2px_0_0_var(--color-accent)]">
                    <td className="py-1.5 pr-2"><span className="font-medium text-text">{p.label}</span><span className="ml-1.5 text-[10px] text-muted">{p.group}</span>{p.hint && <div className="text-[10px] text-muted">{p.hint}</div>}</td>
                    {ROLES.map((r) => <td key={r.id} className="py-1.5 pr-2 text-center">
                      <input type="checkbox" aria-label={`${p.label} — ${r.label}`} checked={grants[r.id].includes(p.id)}
                        disabled={r.id === 'admin' && isAdminPlus(session)}
                        onChange={(e) => setGrants((prev) => ({ ...prev, [r.id]: e.target.checked ? [...prev[r.id], p.id] : prev[r.id].filter((id) => id !== p.id) }))} className="h-4 w-4 accent-[var(--color-accent)]" />
                    </td>)}
                  </tr>)}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-[11px] text-muted">{PERMISSIONS.length} privilégios em {new Set(PERMISSIONS.map((p) => p.group)).size} áreas. Papéis padrão: {ROLES.map((r) => `${r.label} (${DEFAULT_GRANTS[r.id].length})`).join(' · ')}.</p>
          </Section>

          <Section title="Papel de cada usuário" hint="Escolha o nível de acesso de uma conta cadastrada">
            {extraUsers.length ? <div className="space-y-1.5">{extraUsers.map((u) => {
              const role = normalizeRole(roleAssign[String(u.email).toLowerCase()] || String(u.role || 'user'))
              return <div key={u.id} className="flex items-center gap-2 rounded-md bg-surface-2 px-3 py-2 text-sm">
                <div className="min-w-0 flex-1"><div className="truncate font-medium">{u.name}</div><div className="truncate text-[11px] text-muted">{u.email}</div></div>
                <Select aria-label={`Papel de ${u.name}`} className="!w-40" value={role} onChange={(e) => {
                  const next = e.target.value as Role
                  saveRoleAssignment(String(u.email), next)
                  setRoleAssign(readRoleAssignments())
                  store.patch((d) => {
                    const rows = d.sync.extraTables?.users as Record<string, unknown>[] | undefined
                    const row = rows?.find((x) => String(x.id) === String(u.id))
                    if (row) row.role = next
                  })
                  logAction('Papel alterado', `${u.name} → ${ROLES.find((r) => r.id === next)?.label || next}`)
                  toast('success', 'Papel atualizado.')
                }}>{ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</Select>
              </div>
            })}</div> : <EmptyState icon={<Users size={18} />} title="Nenhum usuário adicional" body="Cadastre usuários na aba Usuários para definir papéis." />}
          </Section>
        </div>
      )}

      <Modal open={!!showConfirm} onClose={() => setShowConfirm(null)} title={showConfirm?.title || ''}>
        <p className="text-sm text-muted">{showConfirm?.body}</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setShowConfirm(null)}>Cancelar</Button>
          <Button variant="danger" onClick={() => { showConfirm?.action(); setShowConfirm(null) }}>Confirmar</Button>
        </div>
      </Modal>
    </div>
  )
}
