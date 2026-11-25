import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, CalendarDays, Copy, Download, ExternalLink, ListMusic, MapPin, Mic2, Plus, Presentation, Save, Share2, Trash2, Users } from 'lucide-react'
import { useDb, store, fmtDate } from '../lib/store'
import type { RepertoireSong } from '../lib/types'
import { transposeSheet, KEYS } from '../lib/chords'
import { shareUrl } from '../lib/share'
import ChordViewer from '../components/ChordViewer'
import { Button, Card, EmptyState, Field, Modal, PageTitle, Select, Switch, useToast } from '../components/ui'

const CATEGORIES = ['Louvor', 'Concerto', 'Casamento', 'Festa', 'Ensaio', 'Outro']

export function MyLists() {
  const db = useDb()
  const nav = useNavigate()
  const toast = useToast()
  const [q, setQ] = useState('')
  const lists = db.repertoires.filter((r) => `${r.name} ${r.description}`.toLowerCase().includes(q.toLowerCase()))
  return <div>
    <PageTitle title="Meus repertórios" subtitle="Organize músicas para cada encontro e compartilhe com a equipe."
      actions={<Link to="/newlist" className="btn-primary"><Plus size={15} /> Novo repertório</Link>} />
    <div className="mb-4 max-w-sm"><Field value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar repertório" aria-label="Buscar repertório" /></div>
    {!lists.length ? <EmptyState icon={<ListMusic size={32} />} title="Nenhum repertório por aqui" body="Crie um repertório para agrupar cifras e apresentar no palco."
      action={<Link to="/newlist" className="btn-primary">Criar repertório</Link>} /> :
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {lists.map((r) => <Card key={r.id} className="flex flex-col gap-2 p-4">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-lg font-semibold">{r.name}</h2>
            <span className="chip">{r.category}</span>
          </div>
          {r.description && <p className="text-sm text-muted">{r.description}</p>}
          <div className="mt-1 space-y-1 text-xs text-muted">
            <p className="flex items-center gap-1"><CalendarDays size={13} /> {fmtDate(r.eventDate)}</p>
            <p className="flex items-center gap-1"><MapPin size={13} /> {r.location || 'Sem local'}</p>
            <p className="flex items-center gap-1"><Users size={13} /> {r.leader || 'Sem líder'} · {r.songs.length} música(s)</p>
          </div>
          {!!r.tags.length && <div className="flex flex-wrap gap-1">{r.tags.map((t) => <span key={t} className="chip">{t}</span>)}</div>}
          <div className="mt-auto flex flex-wrap gap-2 pt-3">
            <Link to={`/repertoire?id=${r.id}`} className="btn-primary !text-sm">Visualizar repertório completo</Link>
            <Link to={`/live?id=${r.id}`} className="btn-secondary !text-sm"><Presentation size={14} /> Apresentar</Link>
            <Button size="sm" variant="ghost" aria-label={`Duplicar ${r.name}`} title="Duplicar repertório" onClick={() => { if (store.duplicateRepertoire(r.id)) toast('success', 'Cópia criada neste dispositivo.'); else toast('error', 'Não foi possível duplicar: verifique o espaço no dispositivo.') }}><Copy size={14} /></Button>
            <Button size="sm" variant="ghost" className="text-danger" onClick={() => { if (confirm(`Excluir “${r.name}”?`)) { store.deleteRepertoire(r.id); toast('info', 'Repertório removido.') } }}><Trash2 size={14} /></Button>
          </div>
        </Card>)}
      </div>}
  </div>
}

export function NewList() {
  const db = useDb()
  const nav = useNavigate()
  const toast = useToast()
  const [params] = useSearchParams()
  const edit = db.repertoires.find((r) => r.id === params.get('id'))
  const [name, setName] = useState(edit?.name || '')
  const [description, setDescription] = useState(edit?.description || '')
  const [eventDate, setEventDate] = useState(edit?.eventDate?.slice(0, 10) || '')
  const [location, setLocation] = useState(edit?.location || '')
  const [leader, setLeader] = useState(edit?.leader || '')
  const [category, setCategory] = useState(edit?.category || 'Louvor')
  const [groupId, setGroupId] = useState(edit?.groupId || '')
  const [isPublic, setIsPublic] = useState(edit?.isPublic || false)
  const [tagInput, setTagInput] = useState('')
  const [tags, setTags] = useState<string[]>(edit?.tags || [])
  const [items, setItems] = useState<RepertoireSong[]>(edit?.songs || [])
  const [songSearch, setSongSearch] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)

  const available = db.songs.filter((s) => `${s.title} ${s.artist}`.toLowerCase().includes(songSearch.toLowerCase()) && !items.some((i) => i.songId === s.id))
  const canSave = !!name.trim() && items.length > 0

  function move(index: number, dir: number) {
    setItems((list) => {
      const next = [...list]
      const j = index + dir
      if (j < 0 || j >= next.length) return list
      ;[next[index], next[j]] = [next[j], next[index]]
      return next
    })
  }

  function save() {
    if (!canSave) return
    const data = { name: name.trim(), description, eventDate: eventDate ? new Date(eventDate + 'T12:00:00').toISOString() : '', location, leader, category, groupId: groupId || undefined, isPublic, tags, songs: items }
    if (edit) { store.updateRepertoire(edit.id, data); toast('success', 'Repertório atualizado.'); nav('/repertoires'); return }
    const created = store.addRepertoire(data)
    if (!created) { toast('error', 'Não foi possível salvar: verifique o espaço no dispositivo.'); return }
    toast('success', 'Repertório salvo.')
    nav('/repertoires')
  }

  return <div>
    <PageTitle title={edit ? 'Editar repertório' : 'Novo repertório'} subtitle="Informações básicas, músicas e compartilhamento."
      actions={<Button variant="primary" disabled={!canSave} onClick={save}><Save size={15} /> Salvar repertório</Button>} />
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="space-y-3 p-4 lg:col-span-2">
        <h2 className="font-semibold">Informações básicas</h2>
        <Field label="Nome do repertório *" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Culto de domingo" />
        <Field label="Descrição (opcional)" value={description} onChange={(e) => setDescription(e.target.value)} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Data do evento" type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
          <Field label="Local (opcional)" value={location} onChange={(e) => setLocation(e.target.value)} />
          <Field label="Líder (opcional)" value={leader} onChange={(e) => setLeader(e.target.value)} />
          <Select label="Categoria" value={category} onChange={(e) => setCategory(e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>
        </div>
        <Select label="Compartilhar com grupo (opcional)" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
          <option value="">Nenhum grupo</option>{db.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </Select>
        <div className="flex items-start justify-between gap-3 rounded-sm border border-border p-3">
          <div><p className="text-sm font-medium">Compartilhamento público</p><p className="text-xs text-muted">Gera um link de leitura: uma cópia deste repertório vai dentro da URL. Qualquer pessoa com o link poderá vê-lo sem entrar; o link não pode ser revogado.</p></div>
          <Switch checked={isPublic} onChange={setIsPublic} label="Compartilhamento público" />
        </div>
        <div>
          <span className="mb-1 block text-sm font-medium">Tags (opcional)</span>
          <div className="flex gap-2">
            <input className="field" value={tagInput} placeholder="Pressione Enter para adicionar" onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); const t = tagInput.trim(); if (t && !tags.includes(t)) setTags([...tags, t]); setTagInput('') } }} />
          </div>
          <div className="mt-2 flex flex-wrap gap-1">{tags.map((t) => <button key={t} className="chip hover:text-danger" title="Remover tag" onClick={() => setTags(tags.filter((x) => x !== t))}>{t} ×</button>)}</div>
        </div>
      </Card>

      <Card className="flex flex-col p-4">
        <h2 className="mb-2 font-semibold">Músicas do repertório</h2>
        <Button variant="primary" onClick={() => setPickerOpen(true)}><Plus size={15} /> Adicionar músicas</Button>
        {!items.length ? <div className="flex flex-1 flex-col items-center justify-center py-10 text-center text-muted">
          <ListMusic size={30} /><p className="mt-2 text-sm">Adicione músicas para começar.</p>
        </div> : <ol className="scrollbar mt-3 max-h-[480px] space-y-1 overflow-y-auto">
          {items.map((it, i) => {
            const s = db.songs.find((x) => x.id === it.songId)
            if (!s) return null
            const transposed = transposeSheet(s.content, it.transpose, s.key).split('\n').find((l) => l.trim() && !/^\[/.test(l.trim())) || '—'
            return <li key={it.songId} className="rounded-sm border border-border p-2">
              <div className="flex items-center gap-2">
                <span className="w-5 text-center text-xs text-muted">{i + 1}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{s.title}</span><span className="block text-xs text-muted">{s.artist || '—'}</span></span>
                <div className="flex"><Button size="sm" variant="ghost" aria-label="Subir" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={13} /></Button>
                  <Button size="sm" variant="ghost" aria-label="Descer" disabled={i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown size={13} /></Button>
                  <Button size="sm" variant="ghost" aria-label="Remover" className="text-danger" onClick={() => setItems(items.filter((x) => x.songId !== s.id))}><Trash2 size={13} /></Button></div>
              </div>
              <div className="mt-1 flex items-center gap-2 pl-7">
                <Select aria-label={`Tom de ${s.title}`} className="!w-20 !py-1 !text-xs" value={String(it.transpose)}
                  onChange={(e) => setItems(items.map((x) => x.songId === s.id ? { ...x, transpose: Number(e.target.value) } : x))}>
                  {KEYS.map((k, idx) => <option key={k} value={idx - KEYS.indexOf(s.key)}>{k}</option>)}
                </Select>
                <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-muted">{transposed}</span>
              </div>
            </li>
          })}
        </ol>}
      </Card>
    </div>

    <Modal open={pickerOpen} onClose={() => setPickerOpen(false)} title="Adicionar músicas">
      <Field value={songSearch} onChange={(e) => setSongSearch(e.target.value)} placeholder="Buscar música" aria-label="Buscar música" />
      <div className="scrollbar mt-3 max-h-80 space-y-1 overflow-y-auto">
        {available.map((s) => <button key={s.id} className="flex w-full items-center justify-between rounded-sm px-3 py-2 text-left hover:bg-surface-2"
          onClick={() => { setItems([...items, { songId: s.id, transpose: 0, notes: '' }]); setPickerOpen(false); setSongSearch('') }}>
          <span><span className="block text-sm font-medium">{s.title}</span><span className="block text-xs text-muted">{s.artist} · Tom {s.key}</span></span><Plus size={14} className="text-accent" />
        </button>)}
        {!available.length && <p className="py-6 text-center text-sm text-muted">Nenhuma música disponível com esse filtro.</p>}
      </div>
    </Modal>
  </div>
}

export function ViewRepertoire() {
  const db = useDb()
  const toast = useToast()
  const [params] = useSearchParams()
  const rep = db.repertoires.find((r) => r.id === params.get('id'))
  const [openSong, setOpenSong] = useState<string | null>(null)
  const [transposeAll, setTransposeAll] = useState(0)

  if (!rep) return <EmptyState title="Repertório não encontrado" body="O link pode estar desatualizado ou o repertório foi removido." action={<Link to="/repertoires" className="btn-primary">Ver repertórios</Link>} />

  function download() {
    const payload = JSON.stringify({ name: rep!.name, eventDate: rep!.eventDate, songs: rep!.songs.map((it) => {
      const s = db.songs.find((x) => x.id === it.songId)
      return { title: s?.title, artist: s?.artist, key: s?.key, content: transposeSheet(s?.content || '', it.transpose + transposeAll, s?.key) }
    }) }, null, 2)
    const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = `${rep!.name}.json`; a.click(); URL.revokeObjectURL(url)
    toast('success', 'Repertório baixado.')
  }
  async function share() {
    if (!rep!.isPublic) {
      toast('info', 'Ative “Compartilhamento público” em Editar para gerar o link.')
      return
    }
    try {
      const url = shareUrl(rep!, db)
      await navigator.clipboard.writeText(url)
      toast('success', 'Link de leitura copiado. Quem receber poderá ver este repertório sem entrar.')
    } catch (err) {
      toast('error', (err as Error).message)
    }
  }

  return <div>
    <PageTitle title={rep.name} subtitle={`${fmtDate(rep.eventDate)} · ${rep.location || 'Sem local'} · ${rep.songs.length} música(s) · ${rep.category}`}
      actions={<>
        <Link to={`/live?id=${rep.id}`} className="btn-primary !text-sm"><Presentation size={15} /> Apresentar</Link>
        <Button size="sm" onClick={() => toast('info', 'Pedal disponível no modo Apresentar.')}><Mic2 size={14} /> Pedal</Button>
        <Button size="sm" variant="ghost" onClick={download}><Download size={14} /> Baixar</Button>
        <Button size="sm" variant="ghost" onClick={share}><Share2 size={14} /> Compartilhar</Button>
        <Link to={`/newlist?id=${rep.id}`} className="btn-ghost !text-sm">Editar</Link>
      </>} />
    <Card className="mb-4 flex flex-wrap items-center gap-3 p-3">
      <span className="text-sm font-medium">Transpor todas:</span>
      <Button size="sm" onClick={() => setTransposeAll((n) => n - 1)}>−</Button>
      <span className="w-8 text-center font-mono text-accent">{transposeAll > 0 ? `+${transposeAll}` : transposeAll}</span>
      <Button size="sm" onClick={() => setTransposeAll((n) => n + 1)}>+</Button>
      <span className="ml-auto text-xs text-muted">Informações do evento: {rep.leader || 'Sem líder'} · {rep.description || 'Sem descrição'}</span>
    </Card>
    <Card className="scrollbar overflow-x-auto">
      <table className="w-full min-w-[1000px] border-collapse">
        <thead className="border-b border-border bg-surface-2"><tr>
          <th className="th">#</th><th className="th">Música</th><th className="th">Artista</th><th className="th">Tom</th>
          <th className="th">BPM</th><th className="th">Preview transposto</th><th className="th">Observações</th><th className="th">Vídeo</th><th className="th">Ações</th>
        </tr></thead>
        <tbody className="divide-y divide-border">
          {rep.songs.map((it, i) => {
            const s = db.songs.find((x) => x.id === it.songId)
            if (!s) return null
            const total = it.transpose + transposeAll
            const preview = transposeSheet(s.content, total, s.key).split('\n').find((l) => l.trim() && !/^\[/.test(l.trim())) || '—'
            return <tr key={it.songId} className="hover:bg-surface-2/50">
              <td className="td text-muted">{i + 1}</td>
              <td className="td font-medium">{s.title}</td>
              <td className="td text-muted">{s.artist || '—'}</td>
              <td className="td font-mono text-accent">{total ? `${total > 0 ? '+' : ''}${total}` : s.key}</td>
              <td className="td text-muted">{s.bpm || '—'}</td>
              <td className="td max-w-[220px] truncate font-mono text-xs text-muted">{preview}</td>
              <td className="td text-muted">{it.notes || '—'}</td>
              <td className="td">{s.youtubeUrl ? <a className="link" href={s.youtubeUrl} target="_blank" rel="noreferrer" aria-label="Abrir vídeo"><ExternalLink size={14} /></a> : '—'}</td>
              <td className="td"><Button size="sm" variant="ghost" onClick={() => setOpenSong(s.id)}>Abrir</Button></td>
            </tr>
          })}
        </tbody>
      </table>
    </Card>
    {openSong && (() => {
      const s = db.songs.find((x) => x.id === openSong)
      if (!s) return null
      const item = rep.songs.find((x) => x.songId === openSong)
      return <Modal open onClose={() => setOpenSong(null)} title={s.title} wide>
        <ChordViewer song={s} baseTranspose={(item?.transpose || 0) + transposeAll} />
      </Modal>
    })()}
  </div>
}

export function LiveSetlist() {
  const db = useDb()
  const [params] = useSearchParams()
  const rep = db.repertoires.find((r) => r.id === params.get('id')) || db.repertoires[0]
  const [index, setIndex] = useState(0)
  if (!rep) return <EmptyState title="Nenhum repertório" body="Crie um repertório antes de apresentar." action={<Link to="/newlist" className="btn-primary">Novo repertório</Link>} />
  const item = rep.songs[index]
  const song = db.songs.find((s) => s.id === item?.songId)
  const step = (d: number) => setIndex((n) => (n + d + rep.songs.length) % rep.songs.length)
  useEffectKey(step)

  return <div>
    <PageTitle title={rep.name} subtitle={`Apresentação · ${index + 1} de ${rep.songs.length}`}
      actions={<><Button onClick={() => step(-1)}>← Anterior</Button><Button onClick={() => step(1)}>Próxima →</Button><Link to={`/repertoire?id=${rep.id}`} className="btn-ghost !text-sm">Sair</Link></>} />
    <div className="mb-3 flex flex-wrap gap-2">{rep.songs.map((it, i) => {
      const s = db.songs.find((x) => x.id === it.songId)
      return <button key={it.songId} className={`chip ${i === index ? 'section-active !border-accent !text-accent' : ''}`} onClick={() => setIndex(i)}>{i + 1}. {s?.title}</button>
    })}</div>
    {song ? <ChordViewer song={song} mode="performance" baseTranspose={item.transpose} /> : <EmptyState title="Sem músicas" body="Adicione músicas ao repertório para apresentar." />}
  </div>
}

function useEffectKey(step: (d: number) => void) {
  const handler = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement)?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
    if (e.key === 'PageDown' || e.key === 'ArrowDown') step(1)
    if (e.key === 'PageUp' || e.key === 'ArrowUp') step(-1)
  }
  useEffect(() => { document.addEventListener('keydown', handler); return () => document.removeEventListener('keydown', handler) })
}
