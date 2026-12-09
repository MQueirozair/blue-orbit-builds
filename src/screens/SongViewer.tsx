import { useEffect, useMemo, useRef } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { EmptyState } from '../components/ui'
import { useDb, store } from '../lib/store'
import PresentationStage from '../components/PresentationStage'

export default function SongViewer() {
  const db = useDb()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const id = params.get('id') || ''
  const song = useMemo(() => db.songs.find((s) => s.id === id), [db.songs, id])
  const counted = useRef('')

  const songs = useMemo(() => db.songs, [db.songs])
  const index = Math.max(0, songs.findIndex((s) => s.id === id))
  const goTo = (next: number) => {
    const target = songs[(next + songs.length) % songs.length]
    if (target) nav(`/song?id=${target.id}`)
  }

  useEffect(() => {
    if (song && counted.current !== song.id) { counted.current = song.id; store.registerPlay(song.id) }
  }, [song])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key === 'PageDown' || e.key === 'ArrowDown') goTo(index + 1)
      if (e.key === 'PageUp' || e.key === 'ArrowUp') goTo(index - 1)
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  })

  if (!song) return <EmptyState title="Cifra não encontrada" body="Ela pode ter sido removida ou o link está incompleto." action={<Link to="/mysongs" className="btn-primary">Voltar às músicas</Link>} />

  return <PresentationStage
    song={song}
    title="Minhas músicas"
    index={index}
    total={Math.max(1, songs.length)}
    songs={songs.map((s) => ({ title: s.title, artist: s.artist, key: s.key || 'C', bpm: s.bpm }))}
    onPrev={() => goTo(index - 1)}
    onNext={() => goTo(index + 1)}
    onSelect={goTo}
    onExit={() => nav('/mysongs')}
  />
}
