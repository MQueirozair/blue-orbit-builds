import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle, Database, Download, Pencil, Plus, RefreshCw, Save, Search, Trash2, Upload, X,
} from 'lucide-react'
import { Button, Card, EmptyState, Field, Modal, Select, Textarea, useToast } from '../ui'
import { useDb } from '../../lib/store'
import { getCloudUser, isCloudConfigured, onCloudAuth, type CloudUser } from '../../lib/cloud/auth'
import { CORE_ENTITIES, type CloudRecord } from '../../lib/cloud/records'
import {
  cloudCounts, createCloudRow, deleteCloudRow, listCloudRows, parseRecordJson, saveCloudRow,
  type CloudAdminRow,
} from '../../lib/cloud/admin'
import { downloadCloudToLocal, getLastCloudSyncAt, pushAllCloud } from '../../lib/cloud/sync'
import CloudBadge from '../CloudBadge'

const ENTITY_LABELS: Record<string, string> = {
  songs: 'Cifras',
  repertoires: 'Repertórios',
  groups: 'Grupos',
  notes: 'Notas',
  comments: 'Comentários',
  churchEvents: 'Eventos',
  user: 'Perfil',
}

function label(entity: string): string {
  return ENTITY_LABELS[entity] ?? entity
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  return `${(bytes / 1024).toFixed(1)} KB`
}

function formatWhen(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(+date) ? '—' : date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

function preview(data: Record<string, unknown>): string {
  const title = typeof data.title === 'string' ? data.title : typeof data.name === 'string' ? data.name : ''
  if (title) return title
  const raw = JSON.stringify(data)
  return raw.length > 80 ? `${raw.slice(0, 80)}…` : raw
}

/**
 * Aba de administração do banco Supabase (desktop).
 * Lista, edita, cria e exclui registros, além de enviar/baixar o banco inteiro.
 */
export default function CloudPanel({ onLog }: { onLog?: (action: string, details?: string) => void }) {
  const db = useDb()
  const toast = useToast()
  const [user, setUser] = useState<CloudUser | null>(null)
  const [entity, setEntity] = useState('songs')
  const [rows, setRows] = useState<CloudAdminRow[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<CloudAdminRow | null>(null)
  const [draft, setDraft] = useState('')
  const [creating, setCreating] = useState(false)
  const [newEntity, setNewEntity] = useState('songs')
  const [newId, setNewId] = useState('')
  const [newDraft, setNewDraft] = useState('{\n  "id": "",\n  "title": ""\n}')
  const [confirmDownload, setConfirmDownload] = useState(false)
  const [deleting, setDeleting] = useState<CloudAdminRow | null>(null)

  const configured = isCloudConfigured()
  const entities = useMemo(() => {
    const extra = Object.keys(db.sync.extraTables ?? {})
    return [...new Set([...CORE_ENTITIES, ...extra])]
  }, [db.sync.extraTables])

  useEffect(() => onCloudAuth(setUser), [])
  useEffect(() => { void getCloudUser().then(setUser) }, [])

  async function refresh(target = entity) {
    if (!user) return
    setLoading(true); setError('')
    try {
      const [list, totals] = await Promise.all([
        listCloudRows(target),
        cloudCounts(entities),
      ])
      setRows(list)
      setCounts(totals)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível ler o Supabase.')
    } finally { setLoading(false) }
  }

  useEffect(() => {
    if (!user) { setRows([]); setCounts({}); return }
    void refresh(entity)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, entity])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((row) => row.recordId.toLowerCase().includes(q) || JSON.stringify(row.data).toLowerCase().includes(q))
  }, [rows, query])

  async function sendAll() {
    setBusy(true); setError('')
    try {
      const sent = await pushAllCloud()
      toast('success', `${sent} registro(s) enviado(s) para o Supabase.`)
      onLog?.('Supabase: enviar tudo', `${sent} registros`)
      await refresh()
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Não foi possível enviar.'
      setError(message); toast('error', message)
    } finally { setBusy(false) }
  }

  async function downloadAll() {
    setBusy(true); setError('')
    try {
      const result = await downloadCloudToLocal()
      toast(result.ok ? 'success' : 'error', result.message)
      if (result.ok) onLog?.('Supabase: baixar para o local', result.message)
      await refresh()
    } finally { setBusy(false); setConfirmDownload(false) }
  }

  function openEdit(row: CloudAdminRow) {
    setEditing(row)
    setDraft(JSON.stringify(row.data, null, 2))
    setError('')
  }

  async function saveEdit() {
    if (!editing) return
    setBusy(true); setError('')
    try {
      const data = parseRecordJson(draft)
      await saveCloudRow(editing.entity, editing.recordId, data)
      toast('success', 'Registro atualizado no Supabase. Baixe para aplicar neste dispositivo.')
      onLog?.('Supabase: editar registro', `${editing.entity}/${editing.recordId}`)
      setEditing(null)
      await refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar.')
    } finally { setBusy(false) }
  }

  async function createRow() {
    const id = newId.trim()
    if (!id) { setError('Informe o ID do novo registro.'); return }
    setBusy(true); setError('')
    try {
      const data = parseRecordJson(newDraft)
      if (newEntity !== 'user' && !data.id) data.id = id
      await createCloudRow(newEntity, id, data)
      toast('success', 'Registro criado no Supabase. Baixe para aplicar neste dispositivo.')
      onLog?.('Supabase: criar registro', `${newEntity}/${id}`)
      setCreating(false); setNewId(''); setNewDraft('{\n  "id": "",\n  "title": ""\n}')
      setEntity(newEntity)
      await refresh(newEntity)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível criar.')
    } finally { setBusy(false) }
  }

  async function confirmDelete() {
    if (!deleting) return
    setBusy(true); setError('')
    try {
      await deleteCloudRow(deleting.entity, deleting.recordId)
      toast('success', 'Registro excluído do Supabase.')
      onLog?.('Supabase: excluir registro', `${deleting.entity}/${deleting.recordId}`)
      setDeleting(null)
      await refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível excluir.')
    } finally { setBusy(false) }
  }

  if (!configured) {
    return <Card className="p-5">
      <div className="flex items-start gap-3">
        <AlertTriangle size={20} className="mt-0.5 shrink-0 text-amber-300" />
        <div>
          <h2 className="text-sm font-bold text-text">Supabase não configurado</h2>
          <p className="mt-1 text-sm text-muted">Defina <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> em <code>.env.local</code> e rode a migração <code>20261206000000_create_mrq_records.sql</code> no SQL Editor do Supabase.</p>
          <p className="mt-2 text-xs text-muted">Enquanto isso, o app segue 100% local, com backup e restauração por arquivo JSON.</p>
        </div>
      </div>
    </Card>
  }

  return <div className="space-y-4">
    <Card className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold text-text"><Database size={16} className="text-accent" /> Banco Supabase</h2>
          <p className="mt-0.5 text-[11px] text-muted">Última sincronização: {formatWhen(getLastCloudSyncAt() ? new Date(getLastCloudSyncAt()!).toISOString() : null)}</p>
        </div>
        <CloudBadge full />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="primary" onClick={sendAll} disabled={!user || busy}><Upload size={13} /> Enviar tudo agora</Button>
        <Button size="sm" onClick={() => setConfirmDownload(true)} disabled={!user || busy}><Download size={13} /> Baixar do Supabase</Button>
        <Button size="sm" variant="ghost" onClick={() => refresh()} disabled={!user || loading}><RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Atualizar</Button>
      </div>
      {!user && <p className="mt-2 text-[11px] text-muted">Conecte a conta Google acima para liberar o banco online.</p>}
      {error && <p role="alert" className="mt-2 rounded-md border border-danger bg-danger/5 p-2 text-xs text-danger">{error}</p>}
    </Card>

    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
      {entities.map((name) => (
        <button key={name} type="button" onClick={() => setEntity(name)}
          className={`card flex items-center justify-between gap-3 p-3 text-left transition-colors ${entity === name ? 'border-accent' : ''}`}>
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold text-text">{label(name)}</span>
            <span className="block text-[10px] text-muted">{name}</span>
          </span>
          <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-bold tabular-nums text-accent">{counts[name] ?? '—'}</span>
        </button>
      ))}
    </div>

    <Card className="p-4">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-text">{label(entity)} <span className="font-normal text-muted">· {filtered.length} registro(s)</span></h2>
          <p className="text-[11px] text-muted">Somente os dados da sua conta (RLS). Até 500 registros por consulta.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative">
            <Search size={13} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-muted" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar ID ou conteúdo" aria-label="Buscar no Supabase"
              className="input h-8 w-52 pl-7 text-xs" />
          </label>
          <Button size="sm" onClick={() => { setCreating(true); setNewEntity(entity); setError('') }} disabled={!user}>
            <Plus size={13} /> Novo registro
          </Button>
        </div>
      </div>

      {!user ? <EmptyState icon={<Database size={18} />} title="Banco online desconectado" body="Conecte sua conta Google do Supabase para ver os registros." />
        : loading && !rows.length ? <p className="p-6 text-center text-sm text-muted">Carregando…</p>
        : !filtered.length ? <EmptyState icon={<Database size={18} />} title="Nada por aqui" body={query ? 'Nenhum registro bate com a busca.' : 'Envie seus dados para o Supabase ou crie um registro.'} />
        : <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="border-b border-border text-[10px] uppercase tracking-wide text-muted">
                <tr>
                  <th className="py-2 pr-3">Registro</th>
                  <th className="py-2 pr-3">Prévia</th>
                  <th className="py-2 pr-3">Atualizado</th>
                  <th className="py-2 pr-3">Excluído</th>
                  <th className="py-2 pr-3 text-right">Tamanho</th>
                  <th className="py-2 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((row) => <tr key={`${row.entity}:${row.recordId}`} className="align-top">
                  <td className="max-w-[180px] truncate py-2 pr-3 font-mono text-[11px] text-text" title={row.recordId}>{row.recordId}</td>
                  <td className="max-w-[260px] truncate py-2 pr-3 text-muted" title={JSON.stringify(row.data)}>{preview(row.data)}</td>
                  <td className="py-2 pr-3 text-muted">{formatWhen(row.updatedAt)}</td>
                  <td className="py-2 pr-3">{row.deletedAt ? <span className="rounded bg-danger/10 px-1.5 py-0.5 text-[10px] font-semibold text-danger">sim</span> : <span className="text-muted">—</span>}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-muted">{formatBytes(row.size)}</td>
                  <td className="py-2 text-right">
                    <div className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => openEdit(row)} title="Ver e editar JSON"><Pencil size={12} /></Button>
                      <Button size="sm" variant="ghost" onClick={() => { setDeleting(row); setError('') }} title="Excluir do Supabase"><Trash2 size={12} /></Button>
                    </div>
                  </td>
                </tr>)}
              </tbody>
            </table>
          </div>}
    </Card>

    <Modal open={!!editing} onClose={() => setEditing(null)} title={`Editar ${editing ? label(editing.entity) : ''}`} wide>
      {editing && <div className="space-y-3">
        <p className="text-xs text-muted">ID <span className="font-mono text-text">{editing.recordId}</span> · alterar aqui muda só o Supabase até você clicar em “Baixar do Supabase”.</p>
        <Textarea label="JSON do registro" rows={16} value={draft} onChange={(e) => setDraft(e.target.value)} spellCheck={false} className="font-mono text-xs" />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setEditing(null)}><X size={14} /> Cancelar</Button>
          <Button variant="primary" onClick={saveEdit} disabled={busy}><Save size={14} /> Salvar no Supabase</Button>
        </div>
      </div>}
    </Modal>

    <Modal open={creating} onClose={() => setCreating(false)} title="Novo registro no Supabase">
      <div className="space-y-3">
        <Select label="Tabela/entidade" value={newEntity} onChange={(e) => setNewEntity(e.target.value)}>
          {entities.map((name) => <option key={name} value={name}>{label(name)} ({name})</option>)}
        </Select>
        <Field label="ID do registro" value={newId} onChange={(e) => setNewId(e.target.value)} placeholder="ex.: song-123" disabled={newEntity === 'user'} hint={newEntity === 'user' ? 'O perfil usa o ID fixo "profile".' : undefined} />
        <Textarea label="JSON" rows={10} value={newDraft} onChange={(e) => setNewDraft(e.target.value)} spellCheck={false} className="font-mono text-xs" />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setCreating(false)}><X size={14} /> Cancelar</Button>
          <Button variant="primary" onClick={createRow} disabled={busy}><Plus size={14} /> Criar</Button>
        </div>
      </div>
    </Modal>

    <Modal open={confirmDownload} onClose={() => setConfirmDownload(false)} title="Baixar do Supabase">
      <p className="text-sm text-muted">Os dados do Supabase vão <strong className="text-text">substituir</strong> a base deste dispositivo. Alterações locais que ainda não foram enviadas serão perdidas.</p>
      <p className="mt-2 text-xs text-muted">Para apenas mesclar sem perder nada, use “Sincronizar agora”.</p>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={() => setConfirmDownload(false)}>Cancelar</Button>
        <Button variant="primary" onClick={downloadAll} disabled={busy}><Download size={14} /> Substituir base local</Button>
      </div>
    </Modal>

    <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Excluir registro do Supabase">
      <p className="text-sm text-muted">Excluir <span className="font-mono text-text">{deleting?.entity}/{deleting?.recordId}</span>? Esta ação não pode ser desfeita.</p>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={() => setDeleting(null)}>Cancelar</Button>
        <Button variant="danger" onClick={confirmDelete} disabled={busy}><Trash2 size={14} /> Excluir</Button>
      </div>
    </Modal>
  </div>
}

export type { CloudRecord }
