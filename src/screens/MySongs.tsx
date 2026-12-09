import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Activity, Edit3, Mic, Music2, Play, Plus, Trash2 } from 'lucide-react'
import { useDb, store, fmtDate, useStorageError } from '../lib/store'
import { detectBpmFromFile } from '../lib/bpm'
import { openFloatingVideo } from '../lib/video'
import type { Song, SongStatus } from '../lib/types'
import { Button, Card, EmptyState, PageTitle, SearchBox, Select, useToast } from '../components/ui'

const LETTERS = ['#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')]
const STATUS_LABEL: Record<SongStatus, string> = { draft: 'Rascunho', ready: 'Pronta', archived: 'Arquivada' }

/** Cores do selo de status, iguais no card (celular) e na tabela (desktop). */
const STATUS_STYLE: Record<SongStatus, string> = {
  draft: 'border-warning/40 bg-warning/10 text-warning',
  ready: 'border-accent/40 bg-accent/10 text-accent',
  archived: 'border-border bg-surface-2 text-muted',
}

/** Amostra do início e do fim da cifra, para conferir a música sem abrir. */
function previewExcerpt(content: string) {
  const lines = content.split('\n')
  const first = lines.slice(0, 20)
  const last = lines.length > 20 ? lines.slice(-20) : []
  const hidden = Math.max(0, lines.length - first.length - last.length)
  return { first, last, hidden }
}

const showPreview = (song: Song, el: HTMLElement, setPreview: (p: { song: Song; x: number; y: number } | null) => void) => {
  const r = el.getBoundingClientRect()
  setPreview({ song, x: r.left + r.width / 2, y: r.bottom })
}

const movePreview = (song: Song, el: HTMLElement, setPreview: (p: { song: Song; x: number; y: number } | null) => void) => {
  const r = el.getBoundingClientRect()
  setPreview({ song, x: r.left + r.width / 2, y: Math.min(r.bottom, window.innerHeight - 320) })
}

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
  const [preview, setPreview] = useState<{ song: Song; x: number; y: number } | null>(null)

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

  const activeFilters = [genre !== 'Todos os Estilos', artist !== 'Todos os Artistas', keyFilter !== 'Todos os Tons', status !== 'Todos os Status', letter !== 'Todos', !!q].filter(Boolean).length

  function clearFilters() {
    setQ('')
    setLetter('Todos')
    setGenre('Todos os Estilos')
    setArtist('Todos os Artistas')
    setKeyFilter('Todos os Tons')
    setStatus('Todos os Status')
  }

  const titleLink = (s: Song, className: string) => (
    <a href={`/song?id=${s.id}`} className={className}
      onClick={(e) => { e.preventDefault(); nav(`/song?id=${s.id}`) }}
      onMouseEnter={(e) => showPreview(s, e.currentTarget, setPreview)}
      onMouseMove={(e) => movePreview(s, e.currentTarget, setPreview)}
      onMouseLeave={() => setPreview(null)}>{s.title}</a>
  )

  return <div>
    <PageTitle title="Minhas músicas" subtitle={`${db.songs.length} cifra(s) no seu acervo`}
      actions={<Link to="/newsong" className="btn-primary"><Plus size={15} /> Nova música</Link>} />

    {storageError && <div role="alert" className="mb-3 rounded-md border border-danger bg-surface p-3 text-sm text-danger">{storageError}</div>}

    <div className="scrollbar-hide mb-3 flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label="Filtro alfabético">
      <button role="tab" aria-selected={letter === 'Todos'} className={`chip shrink-0 ${letter === 'Todos' ? 'section-active !border-accent !text-accent' : ''}`} onClick={() => setLetter('Todos')}>Todos ({db.songs.length})</button>
      {LETTERS.map((l) => <button key={l} role="tab" aria-selected={letter === l} disabled={!db.songs.some((s) => s.title.toUpperCase().startsWith(l))}
        className={`chip shrink-0 disabled:opacity-30 ${letter === l ? 'section-active !border-accent !text-accent' : ''}`} onClick={() => setLetter(l)}>{l}</button>)}
    </div>

    <Card className="mb-4 p-3">
      <SearchBox value={q} onChange={setQ} placeholder="Título ou trecho da cifra" />
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        <Select aria-label="Estilo" value={genre} onChange={(e) => setGenre(e.target.value)}>{genres.map((g) => <option key={g}>{g}</option>)}</Select>
        <Select aria-label="Artista" value={artist} onChange={(e) => setArtist(e.target.value)}>{artists.map((a) => <option key={a}>{a}</option>)}</Select>
        <Select aria-label="Tom" value={keyFilter} onChange={(e) => setKeyFilter(e.target.value)}>{keys.map((k) => <option key={k}>{k}</option>)}</Select>
        <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option>Todos os Status</option>{Object.entries(STATUS_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Select>
        <Select aria-label="Ordenar" value={sort} onChange={(e) => setSort(e.target.value as 'title' | 'last')}>
          <option value="title">Título ↑</option><option value="last">Último uso ↓</option>
        </Select>
        <Button variant="ghost" size="sm" className="w-full" onClick={clearFilters}>Limpar{activeFilters ? ` (${activeFilters})` : ''}</Button>
      </div>
    </Card>

    {!songs.length ? <EmptyState icon={<Music2 size={32} />} title="Nenhuma música encontrada" body="Ajuste os filtros ou crie uma nova cifra para começar seu acervo."
      action={<Link to="/newsong" className="btn-primary">Nova música</Link>} /> : <>

      {/* Celular e tablet: cards, sem rolagem lateral e com ações agrupadas. */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:hidden">
        {songs.map((s) => {
          const st = s.status || 'ready'
          return <Card key={s.id} className="flex flex-col p-3">
            <div className="flex min-w-0 items-start gap-2">
              <div className="min-w-0 flex-1">
                {titleLink(s, 'block truncate text-[15px] font-semibold leading-snug hover:text-accent')}
                <p className="mt-0.5 truncate text-xs text-muted">{s.artist || 'Sem artista'}</p>
              </div>
              <span className={`chip shrink-0 !py-0.5 ${STATUS_STYLE[st]}`}>{STATUS_LABEL[st]}</span>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="chip !border-accent/40 !bg-accent/10 font-mono !text-accent">{s.key || '—'}</span>
              <span className="chip">{s.bpm ? `${s.bpm} BPM` : 'Sem BPM'}</span>
              {s.bpm && <span className="chip">{s.timeSignature}</span>}
              {s.youtubeUrl && <button type="button" className="chip !text-accent" aria-label={`Ver vídeo de ${s.title}`}
                onClick={() => openFloatingVideo({ title: s.title, url: s.youtubeUrl! })}>▶ Vídeo</button>}
            </div>

            <div className="mt-2 flex items-center justify-between gap-2 border-t border-border/70 pt-2 text-[11px] text-muted">
              <span className="truncate">{s.playCount}x tocada · {fmtDate(s.lastUsedAt)}</span>
              <span className="shrink-0">{s.genre || 'Sem estilo'}</span>
            </div>

            <div className="mt-2 grid grid-cols-4 gap-1.5">
              <Button size="sm" className="w-full !flex-col !gap-0.5 !px-1 !py-1.5" aria-label={`Abrir ${s.title}`} onClick={() => nav(`/song?id=${s.id}`)}><Play size={15} /> Abrir</Button>
              <Button size="sm" variant="ghost" className="w-full !flex-col !gap-0.5 !px-1 !py-1.5" aria-label={`Detectar BPM de ${s.title}`} onClick={() => audioRef.current[s.id]?.click()}><Activity size={15} /> BPM</Button>
              <input ref={(el) => { audioRef.current[s.id] = el }} type="file" accept="audio/*" className="hidden"
                aria-label={`Áudio para detectar BPM de ${s.title}`} onChange={(e) => { void detectBpm(s.id, e.target.files?.[0]); e.target.value = '' }} />
              <Button size="sm" variant="ghost" className="w-full !flex-col !gap-0.5 !px-1 !py-1.5" aria-label={`Editar ${s.title}`} onClick={() => nav(`/newsong?id=${s.id}`)}><Edit3 size={15} /> Editar</Button>
              <Button size="sm" variant="ghost" className="w-full !flex-col !gap-0.5 !px-1 !py-1.5 !text-danger" aria-label={`Excluir ${s.title}`} onClick={() => { if (confirm(`Excluir “${s.title}”?`)) { store.deleteSong(s.id); toast('info', 'Música removida.') } }}><Trash2 size={15} /> Excluir</Button>
            </div>
          </Card>
        })}
      </div>

      {/* Desktop: tabela completa, com todas as colunas. */}
      <Card className="hidden overflow-x-auto scrollbar no-x-scrollbar lg:block">
        <table className="w-full min-w-[980px] border-collapse">
          <thead className="border-b border-border bg-surface-2"><tr>
            <th scope="col" className="th w-8">#</th><th scope="col" className="th">Título</th><th scope="col" className="th">Artista</th>
            <th scope="col" className="th">Tom</th><th scope="col" className="th">BPM</th><th scope="col" className="th">Status</th>
            <th scope="col" className="th">Execuções</th><th scope="col" className="th">Último uso</th><th scope="col" className="th">Vídeo</th><th scope="col" className="th">Ações</th>
          </tr></thead>
          <tbody className="divide-y divide-border">
            {songs.map((s, i) => {
              const st = s.status || 'ready'
              return <tr key={s.id} className="hover:bg-surface-2/50">
                <td className="td text-muted">{i + 1}</td>
                <td className="td">{titleLink(s, 'font-medium hover:text-accent')}</td>
                <td className="td text-muted">{s.artist || '—'}</td>
                <td className="td font-mono text-accent">{s.key}</td>
                <td className="td text-muted">{s.bpm ? <>{s.bpm}<span className="block text-xs">· {s.timeSignature}</span></> : '—'}</td>
                <td className="td"><span className={`chip !py-0.5 !text-xs ${STATUS_STYLE[st]}`}>{STATUS_LABEL[st]}</span></td>
                <td className="td text-muted">{s.playCount}x</td>
                <td className="td text-muted">{fmtDate(s.lastUsedAt)}</td>
                <td className="td">{s.youtubeUrl ? <button type="button" className="link" aria-label={`Vídeo de ${s.title}`} onClick={() => openFloatingVideo({ title: s.title, url: s.youtubeUrl! })}>▶</button> : '—'}</td>
                <td className="td"><div className="flex gap-1">
                  <Button size="sm" variant="ghost" title="Abrir" aria-label={`Abrir ${s.title}`} onClick={() => nav(`/song?id=${s.id}`)}><Play size={14} /></Button>
                  <Button size="sm" variant="ghost" title="Detectar BPM no áudio" aria-label={`Detectar BPM de ${s.title}`} onClick={() => audioRef.current[s.id]?.click()}><Activity size={14} /></Button>
                  <input ref={(el) => { audioRef.current[s.id] = el }} type="file" accept="audio/*" className="hidden"
                    aria-label={`Áudio para detectar BPM de ${s.title}`} onChange={(e) => { void detectBpm(s.id, e.target.files?.[0]); e.target.value = '' }} />
                  <Button size="sm" variant="ghost" title="Editar" aria-label={`Editar ${s.title}`} onClick={() => nav(`/newsong?id=${s.id}`)}><Edit3 size={14} /></Button>
                  <Button size="sm" variant="ghost" title="Excluir" aria-label={`Excluir ${s.title}`} className="text-danger" onClick={() => { if (confirm(`Excluir “${s.title}”?`)) { store.deleteSong(s.id); toast('info', 'Música removida.') } }}><Trash2 size={14} /></Button>
                </div></td>
              </tr>
            })}
          </tbody>
        </table>
      </Card>
    </>}

    {preview && (() => {
      const { first, last, hidden } = previewExcerpt(preview.song.content)
      return <div data-song-preview role="tooltip" aria-label={`Prévia de ${preview.song.title}`}
        className="pointer-events-none fixed z-[90] hidden w-[380px] max-w-[92vw] rounded-xl border border-white/15 bg-[#0B0E14]/95 p-3 font-mono text-[11px] leading-relaxed text-zinc-300 shadow-2xl shadow-black/60 backdrop-blur-xl lg:block"
        style={{ left: Math.max(8, Math.min(preview.x + 16, window.innerWidth - 396)), top: Math.max(8, Math.min(preview.y + 12, Math.max(8, window.innerHeight - 300))) }}>
        <div className="mb-2 flex items-center justify-between gap-2 font-sans">
          <span className="truncate text-xs font-semibold text-white">{preview.song.title}</span>
          <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-zinc-400">{preview.song.key || '—'}</span>
        </div>
        <pre className="max-h-[240px] overflow-hidden whitespace-pre-wrap">{first.join('\n')}{hidden > 0 ? `\n\n… ${hidden} linhas ocultas …\n\n` : '\n\n'}{last.join('\n')}</pre>
      </div>
    })()}
    <p className="mt-4 flex items-center gap-1 text-xs text-muted"><Mic size={12} /> Dica: no computador, passe o mouse sobre o título para conferir o início e o fim da cifra. A detecção de BPM analisa um arquivo de áudio escolhido por você, sem enviá-lo a nenhum servidor.</p>
  </div>
}
