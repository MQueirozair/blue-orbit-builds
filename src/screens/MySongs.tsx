import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Activity, Edit3, Mic, Music2, Play, Plus, Trash2 } from 'lucide-react'
import { useDb, store, fmtDate, useStorageError } from '../lib/store'
import { detectBpmFromFile } from '../lib/bpm'
import type { SongStatus } from '../lib/types'
import { Button, Card, EmptyState, PageTitle, SearchBox, Select, useToast } from '../components/ui'

const LETTERS = ['#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')]
const STATUS_LABEL: Record<SongStatus, string> = { draft: 'Rascunho', ready: 'Pronta', archived: 'Arquivada' }

export default function MySongs() {
  const db = useDb()
  const storageError = useStorageError()
  const nav = useNavigate()
  const toast = useToast()
  const audioRef = useRef<Record<string, HTMLInputElement | null>>({})
  const [q, setQ] = useState('')
  const [letter, setLetter] = useState('Todos')
  const [genre, setGenre] = useState('Todos os Estilos')
  const [artist, setArtist] = useState('Todos os Artistas')
  const [keyFilter, setKeyFilter] = useState('Todos os Tons')
  const [status, setStatus] = useState('Todos os Status')
  const [sort, setSort] = useState<'title' | 'last'>('title')

  const genres = useMemo(() => ['Todos os Estilos', ...new Set(db.songs.map((s) => s.genre).filter(Boolean))], [db.songs])
  const artists = useMemo(() => ['Todos os Artistas', ...new Set(db.songs.map((s) => s.artist).filter(Boolean))], [db.songs])
  const keys = useMemo(() => ['Todos os Tons', ...new Set(db.songs.map((s) => s.key))], [db.songs])

  const songs = useMemo(() => db.songs.filter((s) => {
    const matchQ = !q || `${s.title} ${s.artist} ${s.content}`.toLowerCase().includes(q.toLowerCase())
    const matchLetter = letter === 'Todos' || (letter === '#' ? !/^[A-Za-zÀ-ÿ]/.test(s.title) : s.title.toUpperCase().startsWith(letter))
    return matchQ && matchLetter
      && (genre === 'Todos os Estilos' || s.genre === genre)
      && (artist === 'Todos os Artistas' || s.artist === artist)
      && (keyFilter === 'Todos os Tons' || s.key === keyFilter)
      && (status === 'Todos os Status' || (s.status || 'ready') === status)
  }).sort((a, b) => sort === 'title' ? a.title.localeCompare(b.title, 'pt-BR') : (b.lastUsedAt || b.createdAt).localeCompare(a.lastUsedAt || a.createdAt)),
  [db.songs, q, letter, genre, artist, keyFilter, status, sort])

  async function detectBpm(id: string, file?: File) {
    if (!file) return
    try {
      const bpm = await detectBpmFromFile(file)
      store.updateSong(id, { bpm })
      toast('success', `BPM detectado no áudio: ${bpm}.`)
    } catch (e) { toast('error', `Não foi possível detectar: ${(e as Error).message}`) }
  }

  return <div>
    <PageTitle title="Minhas músicas" subtitle={`${db.songs.length} cifra(s) no seu acervo`}
      actions={<Link to="/newsong" className="btn-primary"><Plus size={15} /> Nova música</Link>} />

    {storageError && <div role="alert" className="mb-3 rounded-md border border-danger bg-surface p-3 text-sm text-danger">{storageError}</div>}

    <div className="mb-3 flex flex-wrap gap-1" role="tablist" aria-label="Filtro alfabético">
      <button role="tab" aria-selected={letter === 'Todos'} className={`chip ${letter === 'Todos' ? 'section-active !border-accent !text-accent' : ''}`} onClick={() => setLetter('Todos')}>Todos ({db.songs.length})</button>
      {LETTERS.map((l) => <button key={l} role="tab" aria-selected={letter === l} disabled={!db.songs.some((s) => s.title.toUpperCase().startsWith(l))}
        className={`chip disabled:opacity-30 ${letter === l ? 'section-active !border-accent !text-accent' : ''}`} onClick={() => setLetter(l)}>{l}</button>)}
    </div>

    <Card className="mb-4 flex flex-wrap items-center gap-2 p-3">
      <SearchBox value={q} onChange={setQ} placeholder="Título ou trecho da cifra" />
      <Select aria-label="Estilo" value={genre} onChange={(e) => setGenre(e.target.value)} className="!w-44">{genres.map((g) => <option key={g}>{g}</option>)}</Select>
      <Select aria-label="Artista" value={artist} onChange={(e) => setArtist(e.target.value)} className="!w-44">{artists.map((a) => <option key={a}>{a}</option>)}</Select>
      <Select aria-label="Tom" value={keyFilter} onChange={(e) => setKeyFilter(e.target.value)} className="!w-36">{keys.map((k) => <option key={k}>{k}</option>)}</Select>
      <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="!w-40">
        <option>Todos os Status</option>{Object.entries(STATUS_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </Select>
      <Select aria-label="Ordenar" value={sort} onChange={(e) => setSort(e.target.value as 'title' | 'last')} className="!w-40">
        <option value="title">Título ↑</option><option value="last">Último uso ↓</option>
      </Select>
      <Button variant="ghost" size="sm" onClick={() => { setQ(''); setLetter('Todos'); setGenre('Todos os Estilos'); setArtist('Todos os Artistas'); setKeyFilter('Todos os Tons'); setStatus('Todos os Status') }}>Limpar</Button>
    </Card>

    {!songs.length ? <EmptyState icon={<Music2 size={32} />} title="Nenhuma música encontrada" body="Ajuste os filtros ou crie uma nova cifra para começar seu acervo."
      action={<Link to="/newsong" className="btn-primary">Nova música</Link>} /> :
      <Card className="scrollbar overflow-x-auto">
        <table className="w-full min-w-[980px] border-collapse">
          <thead className="border-b border-border bg-surface-2"><tr>
            <th scope="col" className="th w-8">#</th><th scope="col" className="th">Título</th><th scope="col" className="th">Artista</th>
            <th scope="col" className="th">Tom</th><th scope="col" className="th">BPM</th><th scope="col" className="th">Status</th>
            <th scope="col" className="th">Execuções</th><th scope="col" className="th">Último uso</th><th scope="col" className="th">Vídeo</th><th scope="col" className="th">Ações</th>
          </tr></thead>
          <tbody className="divide-y divide-border">
            {songs.map((s, i) => <tr key={s.id} className="hover:bg-surface-2/50">
              <td className="td text-muted">{i + 1}</td>
              <td className="td"><Link to={`/song?id=${s.id}`} className="font-medium hover:text-accent">{s.title}</Link></td>
              <td className="td text-muted">{s.artist || '—'}</td>
              <td className="td font-mono text-accent">{s.key}</td>
              <td className="td text-muted">{s.bpm ? <>{s.bpm}<span className="block text-xs">· {s.timeSignature}</span></> : '—'}</td>
              <td className="td"><span className="chip !py-0.5 !text-xs">{STATUS_LABEL[s.status || 'ready']}</span></td>
              <td className="td text-muted">{s.playCount}x</td>
              <td className="td text-muted">{fmtDate(s.lastUsedAt)}</td>
              <td className="td">{s.youtubeUrl ? <a href={s.youtubeUrl} target="_blank" rel="noreferrer" className="link" aria-label={`Vídeo de ${s.title}`}>▶</a> : '—'}</td>
              <td className="td"><div className="flex gap-1">
                <Button size="sm" variant="ghost" title="Abrir" aria-label={`Abrir ${s.title}`} onClick={() => nav(`/song?id=${s.id}`)}><Play size={14} /></Button>
                <Button size="sm" variant="ghost" title="Detectar BPM no áudio" aria-label={`Detectar BPM de ${s.title}`} onClick={() => audioRef.current[s.id]?.click()}><Activity size={14} /></Button>
                <input ref={(el) => { audioRef.current[s.id] = el }} type="file" accept="audio/*" className="hidden"
                  aria-label={`Áudio para detectar BPM de ${s.title}`} onChange={(e) => { void detectBpm(s.id, e.target.files?.[0]); e.target.value = '' }} />
                <Button size="sm" variant="ghost" title="Editar" aria-label={`Editar ${s.title}`} onClick={() => nav(`/newsong?id=${s.id}`)}><Edit3 size={14} /></Button>
                <Button size="sm" variant="ghost" title="Excluir" aria-label={`Excluir ${s.title}`} className="text-danger" onClick={() => { if (confirm(`Excluir “${s.title}”?`)) { store.deleteSong(s.id); toast('info', 'Música removida.') } }}><Trash2 size={14} /></Button>
              </div></td>
            </tr>)}
          </tbody>
        </table>
      </Card>}
    <p className="mt-4 flex items-center gap-1 text-xs text-muted"><Mic size={12} /> Dica: a detecção de BPM analisa um arquivo de áudio escolhido por você, sem enviá-lo a nenhum servidor.</p>
  </div>
}
