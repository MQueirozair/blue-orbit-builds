import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Video } from 'lucide-react'
import { Button, EmptyState, PageTitle } from '../components/ui'
import VideoCarouselPlayer from '../components/VideoCarouselPlayer'
import { useDb } from '../lib/store'
import type { LoopMode } from '../lib/videoCarousel'
import { endOfVideo } from '../lib/videoPlayback'
import { getYouTubeId, youtubeThumbnailUrl } from '../lib/video'
import type { Song } from '../lib/types'

function initialMode(): LoopMode {
  try {
    const value = localStorage.getItem('playback_default')
    return value === 'repeat' || value === 'auto' ? value : 'off'
  } catch {
    return 'off'
  }
}

function VideoThumbnail({ song }: { song: Song }) {
  const [failed, setFailed] = useState(false)
  const id = getYouTubeId(song.youtubeUrl || '')
  if (!id || failed) return <Video size={18} className="mb-2 text-accent" />
  return <img src={youtubeThumbnailUrl(id)} alt={`Miniatura de ${song.title}`}
    className="mb-2 h-24 w-full rounded-md object-cover"
    onError={() => setFailed(true)} />
}

export default function RepertoireVideoCarousel() {
  const db = useDb()
  const [params] = useSearchParams()
  const rep = db.repertoires.find((item) => item.id === params.get('id'))
  const [index, setIndex] = useState(0)
  const [mode, setMode] = useState<LoopMode>(initialMode)
  const [playRequest, setPlayRequest] = useState(0)

  const videos = rep ? rep.songs
    .map((item) => db.songs.find((song) => song.id === item.songId))
    .filter((song): song is Song => Boolean(song?.youtubeUrl)) : []
  const count = videos.length
  const current = count ? videos[index % count] : undefined

  function move(delta: number) {
    if (count > 0) setIndex((value) => (value + delta + count) % count)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (event.key === 'ArrowRight') move(1)
      if (event.key === 'ArrowLeft') move(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [count])

  if (!rep) return <EmptyState
    title="Repertório não encontrado"
    body="O link pode estar desatualizado ou o repertório foi removido."
  />

  return <div>
    <PageTitle title={`Carrossel de Vídeos • ${count} vídeo(s)`} subtitle={rep.name} />

    <div className="mb-4 flex items-center gap-2">
      <Button size="sm" aria-label="Anterior" onClick={() => move(-1)}><ChevronLeft size={15} /> Anterior</Button>
      <Button size="sm" aria-label="Próximo" onClick={() => move(1)}>Próximo <ChevronRight size={15} /></Button>
    </div>

    <div className="no-scrollbar mb-5 flex gap-3 overflow-x-auto pb-2">
      {videos.map((song, position) => (
        <button key={song.id} type="button"
          aria-label={`Selecionar vídeo de ${song.title}`}
          className={`card min-w-44 shrink-0 p-3 text-left ${position === index % count ? 'border-accent' : ''}`}
          onClick={() => { setIndex(position); setPlayRequest((value) => value + 1) }}>
          <div className="relative" data-thumbnail>
            <VideoThumbnail song={song} />
            <span className="chip absolute bottom-1 left-1 !text-xs">{song.key}</span>
          </div>
          <p className="font-semibold">{song.title}</p>
          <p className="text-xs text-muted">{song.artist}</p>
        </button>
      ))}
    </div>

    {current ? <>
      <h2 aria-label="Vídeo selecionado" className="mb-3 text-lg font-semibold">{current.title}</h2>
      <VideoCarouselPlayer key={current.id} song={current} mode={mode} startPlaying={mode === 'auto'} playRequest={playRequest}
        onModeChange={setMode} onNext={() => move(1)} onPrev={() => move(-1)}
        onEnded={() => {
          const result = endOfVideo(index % count, count, mode)
          if (result.action === 'play') setIndex(result.index)
        }} />
    </> : <EmptyState title="Sem vídeos neste repertório" body="Adicione um link do YouTube às músicas para usar o carrossel." />}
  </div>
}
