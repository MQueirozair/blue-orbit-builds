import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Edit3, ListPlus, MessageCircle, NotebookPen, Play, Share2, Trash2, Youtube } from 'lucide-react'
import { useDb, store, fmtDate } from '../lib/store'
import ChordViewer from '../components/ChordViewer'
import { Button, Card, EmptyState, Field, PageTitle, useToast } from '../components/ui'

export default function SongViewer() {
  const db = useDb()
  const nav = useNavigate()
  const toast = useToast()
  const [params] = useSearchParams()
  const id = params.get('id') || ''
  const song = useMemo(() => db.songs.find((s) => s.id === id), [db.songs, id])
  const [mode, setMode] = useState<'reading' | 'performance'>('reading')
  const [note, setNote] = useState('')
  const [comment, setComment] = useState('')
  const counted = useRef('')

  useEffect(() => {
    if (song && counted.current !== song.id) { counted.current = song.id; store.registerPlay(song.id) }
  }, [song])

  useEffect(() => { setNote(db.notes.find((n) => n.songId === id)?.body || '') }, [db.notes, id])
  const comments = db.comments.filter((c) => c.songId === id)

  if (!song) return <EmptyState title="Cifra não encontrada" body="Ela pode ter sido removida ou o link está incompleto." action={<Link to="/mysongs" className="btn-primary">Voltar às músicas</Link>} />

  async function share() {
    const url = window.location.href
    try { await navigator.clipboard.writeText(url); toast('success', 'Link copiado.') }
    catch { toast('info', `Link: ${url}`) }
  }

  return <div>
    <PageTitle title={song.title} subtitle={`${song.artist || 'Sem artista'} · Tom ${song.key}${song.bpm ? ` · ${song.bpm} BPM · ${song.timeSignature}` : ''} · ${song.playCount} execução(ões)${song.lastUsedAt ? ` · último uso ${fmtDate(song.lastUsedAt)}` : ''}`}
      actions={<>
        <Button size="sm" onClick={() => setMode(mode === 'reading' ? 'performance' : 'reading')}>
          {mode === 'reading' ? <><Play size={14} /> Modo Performance</> : <><NotebookPen size={14} /> Modo Leitura</>}
        </Button>
        {song.youtubeUrl && <a className="btn-secondary !text-sm" href={song.youtubeUrl} target="_blank" rel="noreferrer"><Youtube size={15} /> Vídeo</a>}
        <Button size="sm" variant="ghost" onClick={share}><Share2 size={14} /> Compartilhar</Button>
        <Button size="sm" variant="ghost" onClick={() => nav(`/newsong?id=${song.id}`)}><Edit3 size={14} /> Editar</Button>
        <Button size="sm" variant="ghost" className="text-danger" onClick={() => { if (confirm('Excluir esta cifra?')) { store.deleteSong(song.id); nav('/mysongs') } }}><Trash2 size={14} /></Button>
      </>} />

    <ChordViewer song={song} mode={mode} />

    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      <Card className="p-4">
        <h2 className="mb-2 flex items-center gap-2 text-lg font-semibold"><NotebookPen size={17} className="text-accent" /> Minhas notas pessoais</h2>
        <p className="mb-2 text-xs text-muted">Só você vê este texto. Ele fica salvo neste dispositivo.</p>
        <textarea className="field min-h-24" value={note} placeholder="Ex.: entrada no segundo verso, acorde diferente na ponte…" onChange={(e) => setNote(e.target.value)} />
        <div className="mt-2 flex justify-end"><Button size="sm" variant="primary" onClick={() => { store.saveNote(song.id, note); toast('success', 'Nota salva.') }}>Salvar nota</Button></div>
      </Card>
      <Card className="p-4">
        <h2 className="mb-2 flex items-center gap-2 text-lg font-semibold"><MessageCircle size={17} className="text-accent" /> Comentários da cifra</h2>
        <div className="scrollbar mb-3 max-h-40 space-y-2 overflow-y-auto">
          {!comments.length && <p className="text-sm text-muted">Nenhum comentário ainda.</p>}
          {comments.map((c) => <div key={c.id} className="rounded-sm bg-surface-2 p-2 text-sm">
            <span className="font-semibold">{c.author}</span><span className="ml-2 text-xs text-muted">{fmtDate(c.createdAt)}</span>
            <p className="mt-1">{c.body}</p>
          </div>)}
        </div>
        <Field value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Escreva um comentário..." aria-label="Novo comentário" />
        <div className="mt-2 flex justify-end"><Button size="sm" variant="primary" disabled={!comment.trim()} onClick={() => { store.addComment(song.id, comment.trim()); setComment(''); toast('success', 'Comentário publicado.') }}>Comentar</Button></div>
      </Card>
    </div>
    <div className="mt-4"><Link to="/newlist" className="btn-secondary text-sm"><ListPlus size={15} /> Adicionar a um repertório</Link></div>
  </div>
}
