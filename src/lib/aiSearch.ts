/** Busca de cifras fora do app: le os resultados como texto, nunca executa HTML remoto. */
import { IMPORT_HOSTS, fetchImportedPage, parseImportedPage, validateImportUrl, type PreparedChord } from './importLink'

export type OnlineResult = { url: string; title: string; snippet: string; site: string }

const OLLAMA_URL = (import.meta.env?.VITE_OLLAMA_URL as string | undefined) || 'http://127.0.0.1:11434'
const OLLAMA_MODEL = (import.meta.env?.VITE_OLLAMA_MODEL as string | undefined) || 'qwen2.5:1.5b'

/** Decodifica os links de redirecionamento do DuckDuckGo e do Bing. */
export function decodeResultUrl(raw: string): string {
  try {
    const url = new URL(raw)
    const uddg = url.searchParams.get('uddg')
    if (uddg && /duckduckgo\.com$/i.test(url.hostname)) return decodeURIComponent(uddg)
    const bing = url.searchParams.get('u')
    if (bing && /^a1/i.test(bing) && /bing\.com$/i.test(url.hostname)) {
      const bytes = Uint8Array.from(atob(bing.slice(2)), (c) => c.charCodeAt(0))
      return new TextDecoder().decode(bytes)
    }
    return url.href
  } catch { return raw }
}

/** Só aceita os sites de cifra suportados pelo importador. */
export function normalizeResultUrl(raw: string): string {
  let url: string
  try { url = new URL(decodeResultUrl(raw)).href } catch { return '' }
  try {
    const parsed = new URL(url)
    if (parsed.hostname === 'cifraclub.com') parsed.hostname = 'www.cifraclub.com.br'
    if (parsed.protocol !== 'https:') return ''
    const host = parsed.hostname.replace(/^(?:www|en|pt|es)\./, '')
    if (!IMPORT_HOSTS.includes(host)) return ''
    parsed.hash = ''
    return parsed.href.replace(/\/$/, '')
  } catch { return '' }
}

const stripMarkdown = (text: string) => text.replace(/\*\*/g, '').replace(/\*/g, '').replace(/!\[[^\]]*\]/g, '').trim()

/** Extrai links de cifra do markdown devolvido pelo leitor de páginas. */
export function parseSearchResults(markdown: string, limit = 10): OnlineResult[] {
  const lines = String(markdown ?? '').split('\n')
  const results: OnlineResult[] = []
  const seen = new Set<string>()
  for (let i = 0; i < lines.length; i += 1) {
    const match = lines[i].match(/^#{1,4}\s+\[([^\]]+)\]\(([^)]+)\)/)
    if (!match) continue
    const url = normalizeResultUrl(match[2])
    if (!url || seen.has(url)) continue
    seen.add(url)
    const snippet = stripMarkdown(lines.slice(i + 1, i + 4).find((line) => line.trim() && !/^\s*\[!\[/.test(line)) || '')
    const host = new URL(url).hostname.replace(/^(?:www|en|pt|es)\./, '')
    results.push({ url, title: stripMarkdown(match[1]), snippet: snippet.slice(0, 220), site: host })
    if (results.length >= limit) break
  }
  return results
}

async function readText(url: string, timeoutMs: number, init?: RequestInit): Promise<string> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, { ...init, signal: controller.signal, redirect: 'follow' })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return await response.text()
  } finally { clearTimeout(timer) }
}

/** Vários mecanismos: se um falhar, os outros continuam e os resultados são somados. */
const ENGINES = [
  { name: 'DuckDuckGo', url: (q: string) => `https://r.jina.ai/https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}` },
  { name: 'DuckDuckGo Lite', url: (q: string) => `https://r.jina.ai/https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(q)}` },
  { name: 'Bing', url: (q: string) => `https://r.jina.ai/https://www.bing.com/search?q=${encodeURIComponent(q)}` },
  { name: 'Mojeek', url: (q: string) => `https://r.jina.ai/https://www.mojeek.com/search?q=${encodeURIComponent(q)}` },
]

export async function searchOnline(query: string, timeoutMs = 8000): Promise<OnlineResult[]> {
  const term = String(query ?? '').trim()
  if (!term) return []
  const results: OnlineResult[] = []
  const seen = new Set<string>()
  const failures: string[] = []
  for (const engine of ENGINES) {
    try {
      const markdown = await readText(engine.url(`${term} cifra`), timeoutMs)
      for (const item of parseSearchResults(markdown, 20)) {
        if (seen.has(item.url)) continue
        seen.add(item.url)
        results.push(item)
      }
    } catch { failures.push(engine.name) }
    if (results.length >= 12) break
  }
  if (!results.length) {
    const tried = ENGINES.map((e) => e.name).join(', ')
    throw new Error(`Não foi possível buscar na internet (tentamos ${tried}${failures.length ? `; falhas: ${failures.join(', ')}` : ''}). Tente novamente ou use o importador pelo link.`)
  }
  return results.slice(0, 12)
}

/** Refina o termo com o modelo local (Ollama). Falha silenciosamente: a busca segue com o texto original. */
export async function refineQueryWithAI(query: string, timeoutMs = 9000): Promise<{ query: string; used: boolean }> {
  const term = String(query ?? '').trim()
  if (!term) return { query: term, used: false }
  try {
    const body = JSON.stringify({
      model: OLLAMA_MODEL, stream: false,
      prompt: `Você ajuda músicos a encontrar cifras na internet. Transforme o pedido abaixo em uma consulta curta de busca, com título e artista quando souber. Responda apenas a consulta, sem explicação.\nPedido: ${term}`,
    })
    const text = await readText(`${OLLAMA_URL}/api/generate`, timeoutMs, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
    })
    const answer = String((JSON.parse(text) as { response?: string }).response ?? '').trim().replace(/^["']|["']$/g, '').split('\n')[0].trim()
    return answer && answer.length <= 180 ? { query: answer, used: true } : { query: term, used: false }
  } catch { return { query: term, used: false } }
}

/** Abre uma cifra encontrada e devolve a prévia pronta para conferir/salvar. */
export async function importOnlineResult(url: string): Promise<{ url: string; prepared: PreparedChord }> {
  const target = validateImportUrl(normalizeResultUrl(url) || url).href
  const page = await fetchImportedPage(target)
  return { url: page.url, prepared: parseImportedPage(page.html, page.url) }
}
