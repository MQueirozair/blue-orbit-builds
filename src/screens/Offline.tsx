import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Cloud, Database, Download, HardDrive, Upload, WifiOff } from 'lucide-react'
import { useDb, store, useStorageError, STORAGE_LIMIT_BYTES } from '../lib/store'
import { Button, Card, Modal, PageTitle, useToast } from '../components/ui'
import CloudBadge from '../components/CloudBadge'
import { downloadCloudToLocal } from '../lib/cloud'

export default function Offline() {
  const db = useDb()
  const storageError = useStorageError()
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [tab, setTab] = useState<'repertoires' | 'songs'>('repertoires')
  const [confirmDownload, setConfirmDownload] = useState(false)
  const [busyCloud, setBusyCloud] = useState(false)
  const usedMB = store.usedBytes() / 1024 / 1024
  const pct = Math.min(100, (usedMB / (STORAGE_LIMIT_BYTES / 1024 / 1024)) * 100)

  function backup() {
    const url = URL.createObjectURL(new Blob([store.exportJson()], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url; a.download = `mrq-cifras-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click()
    URL.revokeObjectURL(url)
    toast('success', 'Backup salvo no dispositivo.')
  }

  async function restore(file?: File) {
    if (!file) return
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error('Arquivo maior que 20 MB.')
      store.importJson(await file.text())
      toast('success', 'Backup restaurado.')
    } catch (e) { toast('error', `Não foi possível restaurar: ${(e as Error).message}`) }
    if (fileRef.current) fileRef.current.value = ''
  }

  async function baixarDoSupabase() {
    setBusyCloud(true)
    try {
      const result = await downloadCloudToLocal()
      toast(result.ok ? 'success' : 'error', result.message)
    } finally { setBusyCloud(false); setConfirmDownload(false) }
  }

  return <div>
    <PageTitle title="Repertório Offline" subtitle="Seus dados ficam disponíveis neste dispositivo e podem ser exportados a qualquer momento." />
    {storageError && <div role="alert" className="mb-3 rounded-md border border-danger bg-surface p-3 text-sm text-danger">{storageError}</div>}
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="p-4 lg:col-span-2">
        <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold"><HardDrive size={18} className="text-accent" /> Armazenamento usado</h2>
        <div className="mb-1 flex justify-between text-sm"><span>{usedMB.toFixed(1)} MB / {(STORAGE_LIMIT_BYTES / 1024 / 1024).toFixed(0)} MB</span><span className="text-muted">{pct.toFixed(0)}%</span></div>
        <div className="h-2 overflow-hidden rounded-pill bg-surface-2"><div className="h-full rounded-pill bg-accent" style={{ width: `${pct}%` }} /></div>
        <p className="mt-2 text-xs text-muted">Limite por dispositivo nesta versão. Se o limite for atingido, a escrita é desfeita e você vê um aviso — exporte o backup para guardar mais.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="primary" onClick={backup}><Download size={15} /> Salvar backup</Button>
          <Button onClick={() => fileRef.current?.click()}><Upload size={15} /> Restaurar backup</Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" aria-label="Selecionar backup" onChange={(e) => restore(e.target.files?.[0])} />
        </div>
      </Card>
      <Card className="p-4">
        <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold"><WifiOff size={18} className="text-accent" /> Pronto para offline</h2>
        <ul className="space-y-2 text-sm text-muted">
          <li className="flex items-center gap-2"><Database size={14} className="text-success" /> {db.songs.length} cifras salvas localmente</li>
          <li className="flex items-center gap-2"><Database size={14} className="text-success" /> {db.repertoires.length} repertórios em cache</li>
          <li className="flex items-center gap-2"><Database size={14} className="text-success" /> {db.notes.length} notas pessoais</li>
        </ul>
      </Card>
    </div>
    <Card className="p-4 mt-4">
      <h2 className="mb-2 flex items-center gap-2 text-lg font-semibold"><Cloud size={18} className="text-accent" /> Sincronização com o Supabase</h2>
      <p className="mb-3 text-sm text-muted">Suas edições offline ficam na fila e sobem para o Supabase quando a conexão volta. A base deste aparelho continua funcionando sem internet.</p>
      <CloudBadge />
      <p className="mt-3 text-xs text-muted">A sincronização usa a sua conta Google no Supabase. Em Administração → Supabase você vê, edita, envia e baixa toda a base da nuvem.</p>
      <div className="mt-4">
        <Button size="sm" variant="primary" onClick={() => setConfirmDownload(true)} disabled={busyCloud}><Download size={13} /> Baixar do Supabase</Button>
      </div>
    </Card>
    <div className="mt-4">
      <div className="mb-2 flex gap-2">
        <button className={`chip ${tab === 'repertoires' ? 'section-active !border-accent !text-accent' : ''}`} onClick={() => setTab('repertoires')}>Repertórios</button>
        <button className={`chip ${tab === 'songs' ? 'section-active !border-accent !text-accent' : ''}`} onClick={() => setTab('songs')}>Músicas</button>
        <button className="chip" onClick={() => toast('info', 'Salvos: itens baixados individualmente aparecem aqui.')}>Salvos</button>
      </div>
      <Card className="divide-y divide-border">
        {tab === 'repertoires' ? db.repertoires.map((r) => <Link key={r.id} to={`/repertoire?id=${r.id}`} className="flex items-center justify-between p-3 text-sm hover:text-accent">
          <span>{r.name}</span><span className="text-xs text-muted">{r.songs.length} música(s)</span>
        </Link>) : db.songs.slice(0, 30).map((s) => <Link key={s.id} to={`/song?id=${s.id}`} className="flex items-center justify-between p-3 text-sm hover:text-accent">
          <span>{s.title}</span><span className="text-xs text-muted">Tom {s.key}</span>
        </Link>)}
        {!(tab === 'repertoires' ? db.repertoires.length : db.songs.length) && <p className="p-6 text-center text-sm text-muted">Nada em cache ainda.</p>}
      </Card>
    </div>
    <Modal open={confirmDownload} onClose={() => setConfirmDownload(false)} title="Baixar do Supabase">
      <p className="text-sm text-muted">Os dados do Supabase vão <strong className="text-text">substituir</strong> a base deste dispositivo. Alterações locais que ainda não foram enviadas serão perdidas.</p>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => setConfirmDownload(false)}>Cancelar</Button>
        <Button variant="primary" size="sm" onClick={baixarDoSupabase} disabled={busyCloud}>Baixar</Button>
      </div>
    </Modal>
  </div>
}
