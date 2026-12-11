import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, CalendarDays, Check, Clock3, Copy, Download, ExternalLink, GripVertical, ListMusic, MapPin, Mic2, Plus, Presentation, Save, Search, Share2, SlidersHorizontal, Trash2, Users, Video } from 'lucide-react'
import PresentationStage from '../components/PresentationStage'
import { useDb, store, fmtDate } from '../lib/store'
import { useAuth } from '../lib/auth'
import { visibleRepertoires } from '../lib/groupAccess'
import type { RepertoireSong } from '../lib/types'
import { transposeSheet, KEYS } from '../lib/chords'
import { shareUrl } from '../lib/share'
import { openFloatingVideo } from '../lib/video'
import ChordViewer from '../components/ChordViewer'
import { Button, Card, EmptyState, Field, Modal, PageTitle, Select, Switch, useToast } from '../components/ui'

const CATEGORIES = ['Louvor', 'Concerto', 'Casamento', 'Festa', 'Ensaio', 'Outro']

export function MyLists() {
  const db = useDb()
  const { session } = useAuth()
  const nav = useNavigate()
  const toast = useToast()
  const [q, setQ] = useState('')
  const lists = visibleRepertoires(db, session?.email || '').filter((r) => `${r.name} ${r.description}`.toLowerCase().includes(q.toLowerCase()))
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
  const [eventTime, setEventTime] = useState(edit?.eventTime || '')
  const [showTime, setShowTime] = useState(edit?.showTime ?? false)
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
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [overIndex, setOverIndex] = useState<number | null>(null)
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [libQuery, setLibQuery] = useState('')
  const [libKey, setLibKey] = useState('')
  const [libGenre, setLibGenre] = useState('')
  const [libLetter, setLibLetter] = useState('')
  const [libSelected, setLibSelected] = useState<string[]>([])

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

  function reorder(from: number, to: number) {
    if (from === to) return
    setItems((list) => {
      const next = [...list]
      const [item] = next.splice(from, 1)
      if (!item) return list
      next.splice(to, 0, item)
      return next
    })
  }

  function updateItem(index: number, patch: Partial<RepertoireSong>) {
    setItems((list) => list.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  }

  function save() {
    if (!canSave) return
    const data = { name: name.trim(), description, eventDate: eventDate ? new Date(eventDate + 'T12:00:00').toISOString() : '', eventTime: eventTime || undefined, showTime, location, leader, category, groupId: groupId || undefined, isPublic, tags, songs: items }
    if (edit) { store.updateRepertoire(edit.id, data); toast('success', 'Repertório atualizado.'); nav('/repertoires'); return }
    const created = store.addRepertoire(data)
    if (!created) { toast('error', 'Não foi possível salvar: verifique o espaço no dispositivo.'); return }
    toast('success', 'Repertório salvo.')
    nav('/repertoires')
  }

  return <div>
    <PageTitle title={edit ? 'Editar repertório' : 'Novo repertório'} subtitle="Informações básicas, músicas e compartilhamento."
      actions={<Button variant="primary" disabled={!canSave} onClick={save}><Save size={15} /> Salvar repertório</Button>} />
    <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <Card className="space-y-3 p-4">
        <h2 className="font-semibold">Informações básicas</h2>
        <Field label="Nome do repertório *" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Culto de domingo" />
        <Field label="Descrição (opcional)" value={description} onChange={(e) => setDescription(e.target.value)} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Data do evento" type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
          <Field label="Horário (opcional)" type="time" value={eventTime} onChange={(e) => setEventTime(e.target.value)} />
          <Field label="Local (opcional)" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Onde será o evento?" />
          <Field label="Líder (opcional)" value={leader} onChange={(e) => setLeader(e.target.value)} placeholder="Responsável" />
          <Select label="Categoria" value={category} onChange={(e) => setCategory(e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>
          <div className="flex items-end gap-3">
            <div className="flex-1"><p className="mb-1 text-xs font-medium">Exibir Horário</p><p className="text-xs text-muted">{showTime ? 'Horário será exibido' : 'Horário ficará oculto'}</p></div>
            <Switch checked={showTime} label="Exibir Horário" onChange={setShowTime} />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-sm border border-border p-3">
            <div className="flex items-start justify-between gap-3">
              <div><p className="text-sm font-medium">Compartilhamento Público</p><p className="text-xs text-muted">Se ativado, qualquer pessoa com o link poderá ver este repertório sem precisar fazer login.</p></div>
              <Switch checked={isPublic} onChange={setIsPublic} label="Compartilhamento público" />
            </div>
          </div>
          <div className="rounded-sm border border-border p-3">
            <Select label="Compartilhar com Grupo (opcional)" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
              <option value="">Nenhum grupo</option>{db.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </Select>
            <p className="mt-2 text-xs text-muted">Membros do grupo poderão acessar este repertório.</p>
          </div>
        </div>
        <div>
          <span className="mb-1 block text-sm font-medium">Tags (opcional)</span>
          <div className="flex gap-2">
            <input className="field" value={tagInput} placeholder="Digite uma tag e pressione Enter" onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); const t = tagInput.trim(); if (t && !tags.includes(t)) setTags([...tags, t]); setTagInput('') } }} />
          </div>
          <p className="mt-1 text-[11px] text-muted">Pressione Enter para adicionar cada tag.</p>
          <div className="mt-2 flex flex-wrap gap-1">{tags.map((t) => <button key={t} className="chip hover:text-danger" title="Remover tag" onClick={() => setTags(tags.filter((x) => x !== t))}>{t} ×</button>)}</div>
        </div>
      </Card>

      <Card className="flex flex-col p-4">
        <h2 className="mb-2 font-semibold">Músicas do Repertório {items.some((it) => db.songs.find((x) => x.id === it.songId)?.status === 'draft') ? <span title="Músicas ainda não prontas" className="ml-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">⚠ {items.filter((it) => db.songs.find((x) => x.id === it.songId)?.status === 'draft').length} rascunho(s)</span> : null}</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => setPickerOpen(true)}><Plus size={15} /> Adicionar Músicas</Button>
          <Button variant="secondary" onClick={() => setLibraryOpen(true)}><Search size={15} /> Buscar na biblioteca</Button>
        </div>
        {!items.length ? <div className="flex flex-1 flex-col items-center justify-center py-10 text-center text-muted">
          <ListMusic size={30} /><p className="mt-2 text-sm">Adicione músicas para começar.</p>
        </div> : <div className="scrollbar mt-3 max-h-[520px] overflow-auto">
          <table className="w-full min-w-[520px] table-fixed border-collapse text-left text-xs">
            <thead><tr className="border-b border-border text-[10px] uppercase tracking-wide text-muted">
              <th className="w-[5%] py-2 pr-2"></th><th className="w-[20%] py-2 pr-2">Música</th><th className="w-[18%] py-2 pr-2">Artista</th><th className="w-[10%] py-2 pr-2">Tom</th><th className="w-[10%] py-2 pr-2">BPM</th><th className="w-[27%] py-2 pr-2">Observações / Anotações</th><th className="w-[5%] py-2"></th>
            </tr></thead>
            <tbody>
              {items.map((it, i) => {
                const s = db.songs.find((x) => x.id === it.songId)
                if (!s) return null
                return <tr key={`${it.songId}-${i}`} draggable
                  onDragStart={(e) => { setDragIndex(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)) }}
                  onDragOver={(e) => { e.preventDefault(); setOverIndex(i) }}
                  onDrop={(e) => { e.preventDefault(); if (dragIndex !== null) reorder(dragIndex, i); setDragIndex(null); setOverIndex(null) }}
                  onDragEnd={() => { setDragIndex(null); setOverIndex(null) }}
                  className={`border-b border-border/60 align-top ${dragIndex !== null && overIndex === i ? 'bg-accent/5' : ''}`}>
                  <td className="py-2 pr-1"><span draggable role="button" tabIndex={0} aria-label={`Arrastar ${s.title}`} title="Arraste para reordenar"
                    onDragStart={(e) => { setDragIndex(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)) }}
                    onDragEnd={() => { setDragIndex(null); setOverIndex(null) }}
                    className="cursor-grab text-muted active:cursor-grabbing"><GripVertical size={14} /></span></td>
                  <td className="py-2 pr-2"><span className="block font-medium">{s.title}{s.status === 'draft' && <span title="Ainda não pronta" className="ml-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">⚠ Rascunho</span>}</span><span className="mt-1 flex gap-1">
                    <Button size="sm" variant="ghost" aria-label="Subir" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={12} /></Button>
                    <Button size="sm" variant="ghost" aria-label="Descer" disabled={i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown size={12} /></Button>
                  </span></td>
                  <td className="py-2 pr-2 text-muted">{s.artist || '—'}</td>
                  <td className="py-2 pr-2"><Select aria-label={`Tom de ${s.title}`} className="!w-20 !py-1 !text-xs" value={String(it.transpose)}
                    onChange={(e) => updateItem(i, { transpose: Number(e.target.value) })}>
                    {KEYS.map((k, idx) => <option key={`${k}-${idx}`} value={idx - KEYS.indexOf(s.key)}>{k}</option>)}
                  </Select></td>
                  <td className="py-2 pr-2 text-muted">{s.bpm || 120} <span className="text-[10px]">{s.timeSignature || '4/4'}</span></td>
                  <td className="py-2 pr-2"><input className="field !py-1 !text-xs" aria-label={`Observações de ${s.title}`} value={it.notes} placeholder="Observação rápida..." onChange={(e) => updateItem(i, { notes: e.target.value })} />
                    {it.notes.trim() && <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-300"><Check size={10} /> OK</span>}</td>
                  <td className="py-2"><Button size="sm" variant="ghost" aria-label="Remover" className="text-danger" onClick={() => setItems(items.filter((x) => x.songId !== s.id))}><Trash2 size={13} /></Button></td>
                </tr>
              })}
            </tbody>
          </table>
        </div>}
      </Card>
    </div>

    <Modal open={pickerOpen} onClose={() => setPickerOpen(false)} title="Adicionar músicas">
      <Field value={songSearch} onChange={(e) => setSongSearch(e.target.value)} placeholder="Buscar música" aria-label="Buscar música" />
      <div className="scrollbar mt-3 max-h-80 space-y-1 overflow-y-auto">
        {available.map((s) => <button key={s.id} className="flex w-full items-center justify-between gap-3 rounded-lg border border-border bg-bg/40 px-3 py-2.5 text-left transition-colors hover:border-emerald-500/40 hover:bg-emerald-500/5"
          onClick={() => { setItems([...items, { songId: s.id, transpose: 0, notes: '' }]); setPickerOpen(false); setSongSearch('') }}>
          <span className="min-w-0"><span className="block truncate text-sm font-bold text-text">{s.title}</span><span className="block truncate text-xs text-muted">{s.artist || '—'} · Tom {s.key}</span></span>
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-300"><Plus size={16} /></span>
        </button>)}
        {!available.length && <p className="py-6 text-center text-sm text-muted">Nenhuma música disponível com esse filtro.</p>}
      </div>
    </Modal>

    <Modal open={libraryOpen} onClose={() => setLibraryOpen(false)} title="Adicionar músicas ao repertório" wide>
      <p className="mb-3 text-sm text-muted">Busque e filtre para encontrar as músicas desejadas</p>
      <div className="flex flex-wrap gap-2">
        <Field className="min-w-[240px] flex-1" value={libQuery} onChange={(e) => setLibQuery(e.target.value)} placeholder="Buscar por título, artista ou trecho da letra..." aria-label="Buscar por título, artista ou trecho da letra" />
        <Button variant="secondary" title="Buscar"><Search size={15} /></Button>
        <Button variant="secondary" title="Busca por voz"><Mic2 size={15} /></Button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Select className="!w-32" value="" onChange={() => undefined} aria-label="Ordenação"><option>Título</option></Select>
        <Select className="!w-36" value={libKey} onChange={(e) => setLibKey(e.target.value)} aria-label="Todos os tons">
          <option value="">Todos os tons</option>
          {KEYS.map((k, idx) => <option key={`${k}-${idx}`} value={k}>{k}</option>)}
        </Select>
        <Select className="!w-40" value={libGenre} onChange={(e) => setLibGenre(e.target.value)} aria-label="Todos os gêneros">
          <option value="">Todos os gêneros</option>
          {[...new Set(db.songs.map((s) => s.genre).filter(Boolean))].map((g) => <option key={g} value={g}>{g}</option>)}
        </Select>
        <Select className="!w-24" value="" onChange={() => undefined} aria-label="Todas"><option>Todas</option></Select>
        <Button variant="ghost" onClick={() => { setLibQuery(''); setLibKey(''); setLibGenre(''); setLibLetter(''); setLibSelected([]) }}>Limpar</Button>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>{db.songs.filter((s) => {
          const q = libQuery.trim().toLowerCase()
          if (q && !`${s.title} ${s.artist} ${s.content}`.toLowerCase().includes(q)) return false
          if (libKey && s.key !== libKey) return false
          if (libGenre && s.genre !== libGenre) return false
          if (libLetter && !s.title.toUpperCase().startsWith(libLetter)) return false
          return true
        }).length} música(s) encontrada(s)</span>
        <span className="rounded-full bg-sky-500/15 px-2 py-1 font-semibold text-sky-300">{libSelected.length} selecionada(s)</span>
      </div>
      <div className="mt-2 flex gap-2">
        <div className="flex w-9 shrink-0 flex-col items-center gap-0.5 rounded-md border border-border bg-bg/40 p-1">
          <button type="button" aria-label="Primeiras letras" title="Primeiras letras" className="h-5 w-7 rounded text-[10px] text-muted hover:bg-surface-2 hover:text-text" onClick={() => setLibLetter('A')}>▲</button>
          <div className="scrollbar flex max-h-[38vh] flex-1 flex-col overflow-y-auto">
            {['', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')].map((l) => <button key={l || 'all'} type="button" className={`h-5 w-7 rounded text-[10px] font-semibold ${libLetter === l ? 'bg-sky-500 text-white' : 'text-muted hover:bg-surface-2 hover:text-text'}`} onClick={() => setLibLetter(l)}>{l || 'Todas'}</button>)}
          </div>
          <button type="button" aria-label="Últimas letras" title="Últimas letras" className="h-5 w-7 rounded text-[10px] text-muted hover:bg-surface-2 hover:text-text" onClick={() => setLibLetter('Z')}>▼</button>
        </div>
        <div className="scrollbar max-h-[42vh] flex-1 overflow-y-auto rounded-sm border border-border">
          {db.songs.filter((s) => {
            const q = libQuery.trim().toLowerCase()
            if (q && !`${s.title} ${s.artist} ${s.content}`.toLowerCase().includes(q)) return false
            if (libKey && s.key !== libKey) return false
            if (libGenre && s.genre !== libGenre) return false
            if (libLetter && !s.title.toUpperCase().startsWith(libLetter)) return false
            return true
          }).map((s, i) => <label key={s.id} className={`grid grid-cols-[28px_20px_minmax(0,1fr)_48px_72px_44px_22px] cursor-pointer items-center gap-2 border-b border-border px-2 py-1.5 text-xs last:border-0 ${libSelected.includes(s.id) ? 'bg-sky-950/70' : ''}`}>
            <span className="text-right text-muted">{i + 1}</span>
            <input type="checkbox" className="accent-sky-500" checked={libSelected.includes(s.id)} onChange={() => setLibSelected((list) => list.includes(s.id) ? list.filter((x) => x !== s.id) : [...list, s.id])} />
            <span className="min-w-0"><span className="block truncate font-bold text-text">{s.title}</span><span className="block truncate text-muted">{s.artist}{items.some((it) => it.songId === s.id) ? ' · ✓ Já adicionada' : ''}</span></span>
            <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-center text-[10px] font-semibold text-sky-300">{s.key}</span>
            <span className="truncate rounded-full bg-white/5 px-2 py-0.5 text-center text-[10px] text-muted">{s.genre || '—'}</span>
            <span className="text-[10px] tracking-tight text-amber-400">★★★</span>
            <span className="text-center text-[10px]">{items.some((it) => it.songId === s.id) ? <span className="text-emerald-400">✓</span> : '-'}</span>
          </label>)}
        </div>
      </div>
      <div className="sticky bottom-0 -mx-4 -mb-4 mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface px-4 py-3">
        <span className="text-xs text-muted">✓ {libSelected.length} música(s) selecionada(s)</span>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setLibraryOpen(false)}>Cancelar</Button>
          <Button variant="primary" disabled={!libSelected.length} onClick={() => {
            setItems([...items, ...libSelected.map((id) => ({ songId: id, transpose: 0, notes: '' }))])
            setLibraryOpen(false); setLibSelected([]); setLibQuery('')
          }}><Plus size={15} /> Adicionar {libSelected.length} música(s)</Button>
        </div>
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
        <Link to={`/videocarousel?id=${rep.id}`} className="btn-secondary !text-sm"><Video size={15} /> Carrossel de Vídeos</Link>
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
    <Card className="scrollbar no-x-scrollbar overflow-x-auto">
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
              <td className="td">{s.youtubeUrl ? <button type="button" className="link" aria-label={`Abrir vídeo de ${s.title}`} onClick={() => openFloatingVideo({ title: s.title, url: s.youtubeUrl! })}><ExternalLink size={14} /></button> : '—'}</td>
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
  const nav = useNavigate()
  const [params] = useSearchParams()
  const rep = db.repertoires.find((r) => r.id === params.get('id')) || db.repertoires[0]
  const [index, setIndex] = useState(0)
  if (!rep) return <EmptyState title="Nenhum repertório" body="Crie um repertório antes de apresentar." action={<Link to="/newlist" className="btn-primary">Novo repertório</Link>} />
  const item = rep.songs[index]
  const song = db.songs.find((s) => s.id === item?.songId)
  const step = (d: number) => setIndex((n) => (n + d + rep.songs.length) % rep.songs.length)
  useEffectKey(step)

  if (!song) return <EmptyState title="Sem músicas" body="Adicione músicas ao repertório para apresentar." action={<Link to={`/newlist?id=${rep.id}`} className="btn-primary">Editar repertório</Link>} />

  return <PresentationStage
    song={song}
    title={rep.name}
    index={index}
    total={rep.songs.length}
    songs={rep.songs.map((it) => {
      const s = db.songs.find((x) => x.id === it.songId)
      return { title: s?.title || 'Música', artist: s?.artist, key: s?.key || 'C', bpm: s?.bpm, notes: it.notes }
    })}
    baseTranspose={item?.transpose || 0}
    onPrev={() => step(-1)}
    onNext={() => step(1)}
    onSelect={setIndex}
    onExit={() => nav(`/repertoire?id=${rep.id}`)}
  />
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
