/** Importação individual de cifras pela internet: somente texto, nunca executa HTML remoto. */
export const IMPORT_HOSTS = ['cifraclub.com.br', 'cifras.com.br', 'bananacifras.com']

const CHORD_TOKEN = /^[A-G][#b]?(?:(?:maj|min|m|dim|aug|sus|add|M|º|°|\+|\d|\(|\)|\/|#|b|-))*?(?:\/[A-G][#b]?)?$/

export type ImportFormat = {
  tipo: string
  titulo?: string
  artista?: string
  tom?: string
  capo?: number
  fonte?: string
  removidas: number
  aviso?: string
  videos?: VideoRef[]
  youtube?: string
}

export type PreparedChord = { texto: string; formato: ImportFormat }
export type VideoRef = { url: string; origin: string; suggested?: boolean }

export function validateImportUrl(value: string): URL {
  let url: URL
  try { url = new URL(value.trim()) } catch { throw new Error('Link inválido. Cole o endereço HTTPS completo da música.') }
  const allowed = IMPORT_HOSTS.some((host) => url.hostname === host || url.hostname === `www.${host}`
    || (host === 'bananacifras.com' && ['en.', 'pt.', 'es.'].some((p) => url.hostname === p + host)))
  if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443') || !allowed) {
    throw new Error('Use um link HTTPS de um dos três sites, sem usuário, senha ou porta especial.')
  }
  url.hash = ''
  return url
}

export function normalizeText(raw: string): string {
  return String(raw ?? '').replace(/\r\n?/g, '\n').replace(/[\u200B\uFEFF]/g, '').replace(/^\n+|\n+$/g, '')
}

export function isChordLine(line: string): boolean {
  const tokens = line.trim().replace(/^\[[^\]]+\]\s*/, '').split(/\s+/).filter(Boolean)
  return tokens.length > 0 && tokens.every((token) => CHORD_TOKEN.test(token))
}

/** Reconhece e limpa o texto copiado dos sites, preservando a cifra. */
export function prepareChordText(raw: string, force = false): PreparedChord {
  const original = normalizeText(raw)
  const lines = original.split('\n')
  const marker = original.match(/cifraclub\.com\.br|cifra club|cifras\.com\.br|bananacifras\.com|banana cifras/i)
  const site = marker ? (/banana/i.test(marker[0]) ? 'Banana Cifras' : /club/i.test(marker[0]) ? 'Cifra Club' : 'Cifras.com.br') : ''
  if (!site && !force) return { texto: '', formato: { tipo: '', removidas: 0 } }
  let first = lines.findIndex((line) => isChordLine(line) || /^\s*\[(?:intro|refr[aã]o|verso|primeira|parte|estrofe|ponte|solo|final)/i.test(line))
  if (first < 0) return { texto: original, formato: { tipo: site || 'Texto preservado', removidas: 0, aviso: 'Início da cifra não identificado: confira a prévia.' } }
  if (!site) first = 0
  const header = lines.slice(0, first).join('\n')
  const formato: ImportFormat = { tipo: site || 'Texto preservado', removidas: first }
  const key = header.match(/(?:Tom\s*:\s*|Transpose\s+)([A-G][#b]?m?)\b/i)
  const capo = header.match(/(?:Capotraste(?:\s*:\s*|\s+na\s+)|Capo\s*:?\s*)(\d{1,2})/i)
  if (key) formato.tom = key[1]
  if (capo) formato.capo = Number(capo[1])
  const brand = header.split('\n').find((line) => /\s[•·]\s.*(?:bananacifras\.com|cifras\.com\.br)/i.test(line))
  const candidates = header.split('\n').map((line) => line.trim()).filter((line) => line
    && !/^(?:Tom\s*:|Transpose\s|Capo|Afina[çc][ãa]o|Dificuldade|Composi[çc][ãa]o|An[úu]ncio|Menu|Home|Trending|Genres|History|Chats|Playlists|Search|Save to|Instrument|Font size|Split into|Show tabs|Version|Edit$|Print$|Auto-scroll|Keep screen|Cifras?$)/i.test(line)
    && !/https?:\/\/|\.com\b|Cifra Club|Banana Cifras/i.test(line))
  if (brand) {
    formato.artista = brand.split(/\s[•·]\s/)[0].trim()
    formato.titulo = candidates.filter((line) => line !== formato.artista).slice(-1)[0] || ''
  } else if (candidates.length === 2) {
    formato.titulo = candidates[0]
    formato.artista = candidates[1]
  } else if (candidates.length === 1) {
    const match = candidates[0].match(/^(.+?)\s+[-–]\s+(.+)$/)
    if (match) { formato.titulo = match[1]; formato.artista = match[2] } else formato.titulo = candidates[0]
  }
  let body = lines.slice(first)
  const end = body.findIndex((line, i) => i > 0 && /^(?:Informações da música|Related tracks|Composição:|Envio por|Enviado por|https?:\/\/(?:www\.)?(?:cifraclub\.com\.br|cifras\.com\.br|bananacifras\.com)\/)/i.test(line.trim()))
  if (end >= 0) { formato.removidas += body.length - end; body = body.slice(0, end) }
  while (body.length && /^(?:\s*|bananacifras|banana cifras)$/i.test(body[body.length - 1])) body.pop()
  return { texto: normalizeText(body.join('\n')), formato }
}

/** Normaliza qualquer link do YouTube, sem executar o conteúdo da página. */
export function youtubeUrl(value: string): string {
  try {
    let raw = String(value ?? '').trim()
    if (raw.startsWith('//')) raw = `https:${raw}`
    const url = new URL(raw)
    const host = url.hostname.toLowerCase()
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port || raw.length > 2048) return ''
    let id = ''
    if (host === 'youtu.be') id = url.pathname.slice(1).split('/')[0]
    else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(host)) {
      if (url.pathname === '/watch') id = url.searchParams.get('v') ?? ''
      else id = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/]+)/)?.[1] ?? ''
    }
    if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return ''
    const start = url.searchParams.get('t') ?? url.searchParams.get('start') ?? ''
    return `https://www.youtube.com/watch?v=${id}${/^(?:\d+h)?(?:\d+m)?\d+s?$/.test(start) && start.length < 25 ? `&t=${start}` : ''}`
  } catch { return '' }
}

export function videosFromHtml(raw: string): VideoRef[] {
  const doc = new DOMParser().parseFromString(String(raw ?? ''), 'text/html')
  const found: VideoRef[] = []
  const seen = new Set<string>()
  function add(value: string | null, origin: string) {
    const url = youtubeUrl(value ?? '')
    if (!url) return
    const id = new URL(url).searchParams.get('v')
    if (!id || seen.has(id) || found.length >= 20) return
    seen.add(id)
    found.push({ url, origin })
  }
  doc.querySelectorAll('iframe[src],iframe[data-src],iframe[data-lazy-src],embed[src],object[data],meta[property="og:video"],meta[property="og:video:url"],meta[property="og:video:secure_url"]').forEach((node) => {
    if (node.closest('footer,nav,aside')) return
    for (const attr of ['src', 'data-src', 'data-lazy-src', 'data', 'content']) add(node.getAttribute(attr), 'Vídeo incorporado na página')
  })
  doc.querySelectorAll('[data-youtube-id],[data-video-id],[data-youtube-url]').forEach((node) => {
    if (node.closest('footer,nav,aside')) return
    const id = node.getAttribute('data-youtube-id') ?? node.getAttribute('data-video-id')
    if (id && /^[A-Za-z0-9_-]{11}$/.test(id)) add(`https://youtu.be/${id}`, 'Referência de vídeo na página')
    add(node.getAttribute('data-youtube-url'), 'Referência de vídeo na página')
  })
  doc.querySelectorAll('a[href]').forEach((node) => {
    if (!node.closest('footer,nav,aside')) add(node.getAttribute('href'), 'Link do YouTube na página')
  })
  doc.querySelectorAll('script[type="application/ld+json"],script[type="application/json"]').forEach((node) => {
    if (node.textContent.length > 250000) return
    try { const data = JSON.parse(node.textContent) as Record<string, unknown>; scanVideos(data, add, 0) } catch { /* dados inválidos */ }
  })
  doc.querySelectorAll('script').forEach((node) => {
    const code = node.textContent.replace(/\\{1,8}\//g, '/').replace(/\\{1,8}u0026/gi, '&').replace(/\\{1,8}(["'])/g, '$1')
    for (const match of code.matchAll(/(?:https?:)?\/\/(?:www\.|m\.)?(?:youtube(?:-nocookie)?\.com|youtu\.be)\/[^\s"'<>\\]+/gi)) add(match[0], 'Endereço de vídeo nos dados da página')
    for (const match of code.matchAll(/["']?(?:youtube_?id|youtube_?video_?id)["']?\s*:\s*["']([A-Za-z0-9_-]{11})["']/gi)) add(`https://youtu.be/${match[1]}`, 'Identificador YouTube nos dados da página')
  })
  return found
}

function scanVideos(value: unknown, add: (url: string | null, origin: string) => void, depth: number) {
  if (depth > 12 || !value || typeof value !== 'object') return
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === 'string') {
      if (/^(?:youtube_?id|youtube_?video_?id)$/i.test(key) && /^[A-Za-z0-9_-]{11}$/.test(item)) add(`https://youtu.be/${item}`, 'Dados de vídeo da página')
      if (/^(?:embedUrl|contentUrl|youtube|youtubeUrl|videoUrl)$/i.test(key)) add(item, 'Dados de vídeo da página')
    } else scanVideos(item, add, depth + 1)
  }
}

/** Extrai a cifra de um HTML já carregado (Cifra Club, Cifras.com.br, Banana Cifras). */
export function parseImportedHtml(raw: string, link?: string): PreparedChord {
  if (link) validateImportUrl(link)
  const doc = new DOMParser().parseFromString(String(raw ?? ''), 'text/html')
  const found = videosFromHtml(raw)
  doc.querySelectorAll('script,style,iframe,object,embed').forEach((node) => node.remove())
  const blocks = Array.from(doc.querySelectorAll('.cifra_cnt pre, pre.js-tab-content, pre, #cifra, .cifra-content'))
    .map((node) => {
      const copy = node.cloneNode(true) as HTMLElement
      copy.querySelectorAll('br').forEach((br) => br.replaceWith('\n'))
      return copy
    })
    .filter((node) => {
      const lines = (node.textContent ?? '').split('\n')
      return isChordLine(lines.find(isChordLine) ?? '') || /\[(?:Intro|Refrão|Verso)/i.test(node.textContent ?? '')
    })
    .sort((a, b) => (b.textContent?.length ?? 0) - (a.textContent?.length ?? 0))
  if (!blocks.length) throw new Error('Não encontrei um bloco de cifra confiável. Cole o texto da página abaixo.')
  const body = normalizeText(blocks[0].textContent ?? '')
  if (body.length < 20) throw new Error('A cifra retornada está vazia ou incompleta.')
  const title = (doc.querySelector('h1')?.textContent ?? '').trim()
  const artistNode = doc.querySelector('h2.t3, [itemprop="byArtist"]')
    ?? Array.from(doc.querySelectorAll('h2')).find((node) => !node.classList.contains('u-srOnly') && !/^menu\b/i.test(node.textContent?.trim() ?? '') && !(node.id ?? '').startsWith('footer-'))
  const pageText = `${Array.from(doc.querySelectorAll('p,div,span,section,li,h1,h2')).map((node) => node.textContent).join('\n')}\n${doc.body?.textContent ?? ''}`
  const key = pageText.match(/(?:Tom\s*:\s*|Transpose\s+)([A-G][#b]?m?)(?![a-z#b])/i)?.[1]
  const capo = pageText.match(/(?:Capotraste(?:\s*:\s*|\s+na\s+)|Capo\s*:?\s*)(\d{1,2})/i)?.[1]
  return {
    texto: body,
    formato: {
      titulo: title, artista: (artistNode?.textContent ?? '').trim(),
      tom: key, capo: capo ? Number(capo) : undefined,
      tipo: 'Página HTML · prévia preservada', fonte: link ?? '',
      videos: found, youtube: found.length === 1 ? found[0].url : '', removidas: 0,
    },
  }
}

/** Converte o markdown devolvido pelo leitor de páginas em cifra com acordes e letra. */
export function parseImportedMarkdown(raw: string, link?: string): PreparedChord {
  const original = normalizeText(raw)
  const headerLine = original.split('\n').find((line) => /^Title\s*:/i.test(line)) ?? ''
  const content = original.split(/^Markdown Content:\s*$/im)[1] ?? original
  const lines: string[] = []

  for (const source of content.split('\n')) {
    const line = source.replace(/[\u200B\uFEFF]/g, '').trim()
    if (!line || /^#{1,6}\s/.test(line) || /^Tom\s*:\s*$/i.test(line)) continue
    for (const part of line.split(/(\[[^\]]+\])/g)) {
      const piece = part.trim()
      if (!piece) continue
      if (/^\[[^\]]+\]$/.test(piece)) { lines.push(piece); continue }
      const chords: string[] = []
      const plain = piece.replace(/\*\*([^*]+)\*\*/g, (_match, chord: string) => {
        if (CHORD_TOKEN.test(chord.trim())) { chords.push(chord.trim()); return '' }
        return chord
      })
      if (chords.length) lines.push(chords.join(' '))
      const lyric = plain.replace(/\s+/g, ' ').trim()
      if (lyric) lines.push(lyric)
    }
  }

  const texto = normalizeText(lines.join('\n'))
  if (!texto.trim() || !/(^|\n)\[[^\]]+\]/.test(texto) && !isChordLine(texto.split('\n')[0] ?? '')) {
    throw new Error('A cifra retornada está vazia ou incompleta.')
  }

  const cleanTitle = headerLine.replace(/^Title\s*:\s*/i, '').replace(/\s+-\s+Cifra Club\s*$/i, '').trim()
  const pieces = cleanTitle.split(/\s+-\s+/).map((value) => value.trim()).filter(Boolean)
  const artista = pieces.length > 1 ? pieces.pop() : undefined
  const titulo = pieces.join(' - ') || undefined
  const tom = original.match(/^Tom\s*:\s*([A-G][#b]?m?)\s*$/im)?.[1]
  const capo = original.match(/(?:Capotraste(?:\s*:\s*|\s+na\s+)|Capo\s*:?\s*)(\d{1,2})/i)?.[1]
  const video = original.match(/https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?[^"]*v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/i)?.[0]
  const youtube = video ? youtubeUrl(video) : ''

  let fonte = ''
  try { fonte = new URL(link ?? original.match(/^URL Source:\s*(\S+)/im)?.[1] ?? '').hostname.replace(/^www\./, '') } catch { fonte = '' }

  return {
    texto,
    formato: {
      tipo: 'Página convertida · prévia preservada', titulo, artista, tom,
      capo: capo ? Number(capo) : undefined, fonte,
      videos: youtube ? [{ url: youtube, origin: fonte || 'youtube', suggested: true }] : [],
      youtube, removidas: 0,
    },
  }
}

/** Escolhe o conversor conforme o formato devolvido pelo proxy. */
export function parseImportedPage(raw: string, link?: string): PreparedChord {
  const markdown = /Markdown Content:/i.test(raw) || (/^Title\s*:/im.test(raw) && /\*\*[A-G][^*]+\*\*/.test(raw))
  return markdown ? parseImportedMarkdown(raw, link) : parseImportedHtml(raw, link)
}

const PROXIES: { url: (url: string) => string; headers?: Record<string, string> }[] = [
  // HTML primeiro: contém Tom, capo e vídeo, como no MRQ Cifras Editor.
  { url: (url) => `https://r.jina.ai/${url}`, headers: { 'x-respond-with': 'html' } },
  // Markdown é o fallback quando o HTML não traz um bloco de cifra confiável.
  { url: (url) => `https://r.jina.ai/${url}` },
  { url: (url) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}` },
  { url: (url) => `https://corsproxy.io/?url=${encodeURIComponent(url)}` },
  { url: (url) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}` },
]

/** Rejeita páginas de erro/landing que chegam com HTTP 200. */
function looksLikeImportPage(text: string): boolean {
  return /Markdown Content:/i.test(text) || /<pre\b/i.test(text)
    || /id=["']cifra/i.test(text) || /cifra-content/i.test(text) || /class=["'][^"']*cifra/i.test(text)
}

async function getText(url: string, timeoutMs: number, headers?: Record<string, string>): Promise<string> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, { signal: controller.signal, redirect: 'follow', ...(headers ? { headers } : {}) })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const text = await response.text()
    if (!text || text.length < 20) throw new Error('Página vazia')
    return text
  } finally { clearTimeout(timer) }
}

/** Busca a página por proxy público; nunca executa scripts remotos. */
export async function fetchImportedPage(url: string, timeoutMs = 18000): Promise<{ html: string; url: string }> {
  const target = validateImportUrl(url).href
  const deadline = Date.now() + timeoutMs
  let last: unknown
  for (const proxy of PROXIES) {
    const remaining = deadline - Date.now()
    if (remaining <= 1000) break
    try {
      const html = await getText(proxy.url(target), remaining, proxy.headers)
      if (!looksLikeImportPage(html)) { last = new Error('Página inesperada'); continue }
      return { html, url: target }
    } catch (error) { last = error }
  }
  throw new Error(`Não foi possível consultar ${target}${last instanceof Error ? ` (${last.message})` : ''}. Copie a cifra no navegador e use “Preparar colagem”.`)
}
