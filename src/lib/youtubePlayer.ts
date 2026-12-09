// Comandos da IFrame API do YouTube enviados ao player incorporado.
export const YOUTUBE_EMBED_ORIGIN = 'https://www.youtube-nocookie.com'

export function youtubeCommand(func: string, args: unknown[] = []): string {
  return JSON.stringify({ event: 'command', func, args })
}

export function sendYouTubeCommand(
  frame: HTMLIFrameElement | null, func: string, args: unknown[] = [],
): boolean {
  const target = frame?.contentWindow
  if (!target) return false
  try {
    target.postMessage(youtubeCommand(func, args), YOUTUBE_EMBED_ORIGIN)
    return true
  } catch {
    return false
  }
}
