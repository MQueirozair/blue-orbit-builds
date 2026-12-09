import { useCallback, useEffect, useRef, useState } from 'react'
import { ExternalLink, GripVertical, X } from 'lucide-react'
import { useSettings } from '../lib/settings'
import { getYouTubeId, isEmbedError, VIDEO_EVENT, youtubeEmbedUrl, type FloatingVideoRequest } from '../lib/video'

type Position = { x: number; y: number }

const MAX_WIDTH = 480

/** Largura útil da janela (ignora o inchaço do layout viewport em telas pequenas). */
function viewportWidth() {
  if (typeof document === 'undefined') return 1280
  return document.documentElement.clientWidth || window.innerWidth || 1280
}

function viewportHeight() {
  if (typeof document === 'undefined') return 800
  return document.documentElement.clientHeight || window.innerHeight || 800
}

export default function FloatingVideo() {
  const settings = useSettings()
  const [video, setVideo] = useState<FloatingVideoRequest | null>(null)
  const [position, setPosition] = useState<Position>({ x: 0, y: 72 })
  const [blocked, setBlocked] = useState(false)
  const [dragging, setDragging] = useState(false)
  const grab = useRef<Position>({ x: 0, y: 0 })
  const box = useRef<HTMLDivElement | null>(null)

  /** Mantém o quadro sempre dentro da tela, mesmo depois de redimensionar/girar. */
  const clamp = useCallback((next: Position): Position => {
    const w = box.current?.offsetWidth || Math.min(MAX_WIDTH, viewportWidth() * 0.9)
    const h = box.current?.offsetHeight || 320
    const vw = viewportWidth()
    const vh = viewportHeight()
    return {
      x: Math.min(Math.max(0, next.x), Math.max(0, vw - w)),
      y: Math.min(Math.max(0, next.y), Math.max(0, vh - Math.min(h, vh))),
    }
  }, [])

  useEffect(() => {
    const open = (event: Event) => {
      const detail = (event as CustomEvent<FloatingVideoRequest>).detail
      if (!detail?.url) return
      setVideo(detail)
      setBlocked(false)
      const vw = viewportWidth()
      const width = Math.min(MAX_WIDTH, vw * 0.9)
      setPosition({ x: Math.max(0, vw - width - 12), y: 72 })
    }
    window.addEventListener(VIDEO_EVENT, open)
    return () => window.removeEventListener(VIDEO_EVENT, open)
  }, [])

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (isEmbedError(event.data)) setBlocked(true)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  // Redimensionar ou girar o aparelho reposiciona o quadro dentro da tela.
  useEffect(() => {
    const onResize = () => setPosition((p) => clamp(p))
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [clamp])

  useEffect(() => {
    if (!dragging) return
    const move = (event: PointerEvent) => {
      setPosition((p) => clamp({
        x: event.clientX - grab.current.x,
        y: event.clientY - grab.current.y,
      }))
    }
    const stop = () => setDragging(false)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
    }
  }, [dragging, clamp])

  if (!video) return null

  const id = getYouTubeId(video.url)
  const origin = typeof window === 'undefined' ? '' : window.location.origin
  const embed = id ? youtubeEmbedUrl(id, origin, settings.videoLoop) : ''

  return <div ref={box} className="fixed z-50 w-[480px] max-w-[90%] overflow-hidden rounded-md border border-border bg-surface-2 shadow-pop"
    style={{ top: position.y, left: position.x }} role="dialog" aria-label={`Vídeo: ${video.title}`}>
    <div className="flex cursor-grab touch-none items-center gap-2 border-b border-border px-3 py-2 active:cursor-grabbing"
      onPointerDown={(event) => {
        if (event.button !== 0 && event.pointerType === 'mouse') return
        const rect = event.currentTarget.getBoundingClientRect()
        grab.current = { x: event.clientX - rect.left, y: event.clientY - rect.top }
        setDragging(true)
      }}>
      <GripVertical size={16} className="shrink-0 text-muted" />
      <span className="flex-1 truncate text-sm font-medium">{video.title}</span>
      <a className="btn-ghost !px-2 !py-1" href={video.url} target="_blank" rel="noreferrer" aria-label="Abrir vídeo em nova aba">
        <ExternalLink size={15} />
      </a>
      <button className="btn-ghost !px-2 !py-1" aria-label="Fechar vídeo" onClick={() => setVideo(null)}><X size={16} /></button>
    </div>
    {embed && !blocked ? <iframe className="aspect-video w-full" src={embed} title={video.title}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
      : <div className="flex min-h-40 flex-col items-center justify-center gap-3 p-5 text-center">
        <p className="text-sm text-muted">Este vídeo não pode ser exibido dentro do app.</p>
        <a className="btn-primary !text-sm" href={video.url} target="_blank" rel="noreferrer">Abrir no YouTube</a>
      </div>}
  </div>
}
