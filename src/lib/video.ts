// Abertura de vídeo em janela flutuante, sem escrita em rede além do player do YouTube.
export type FloatingVideoRequest = { title: string; url: string }

export const VIDEO_EVENT = 'mrq-open-video'

export function getYouTubeId(url: string): string | null {
  if (!url) return null
  let parsed: URL
  try { parsed = new URL(url) } catch { return null }
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase()
  let id = ''
  if (host === 'youtu.be') id = parsed.pathname.slice(1).split('/')[0]
  else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
    id = parsed.searchParams.get('v') || ''
    if (!id) {
      const parts = parsed.pathname.split('/').filter(Boolean)
      if ((parts[0] === 'embed' || parts[0] === 'v' || parts[0] === 'shorts' || parts[0] === 'live') && parts[1]) id = parts[1]
    }
  }
  id = id.split(/[?#]/)[0]
  return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null
}

export function youtubeThumbnailUrl(id: string): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`
}

export function youtubeEmbedUrl(id: string, origin: string, loop = false, autoplay = true): string {
  const params = new URLSearchParams({ enablejsapi: '1', origin })
  if (autoplay) params.set('autoplay', '1')
  if (loop) params.set('loop', '1'); params.set('playlist', id)
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?${params.toString()}`
}

export function isEmbedError(data: unknown): boolean {
  if (!data || typeof data !== 'object') return false
  const info = data as { event?: unknown; info?: unknown }
  return info.event === 'onError' && [100, 101, 150, 153].includes(Number(info.info))
}

export function openFloatingVideo(request: FloatingVideoRequest) {
  window.dispatchEvent(new CustomEvent(VIDEO_EVENT, { detail: request }))
}
