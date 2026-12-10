import { afterEach, describe, expect, test, vi } from 'vitest'
import { decodeResultUrl, importOnlineResult, normalizeResultUrl, parseSearchResults, refineQueryWithAI, searchOnline } from '../src/lib/aiSearch'

const URL_1 = 'https://www.cifraclub.com.br/gerson-rufino/eu-so-quero-adorar/'
const URL_2 = 'https://www.cifras.com.br/musica/teste/'

const DDG_MARKDOWN = `Title: busca

Markdown Content:

## [Eu Só Quero Adorar - Gerson Rufino - Cifra Club](https://duckduckgo.com/l/?uddg=${encodeURIComponent(URL_1)}&rut=abc)

Aprenda a tocar a **cifra** de Eu Só Quero Adorar.

## [Teste - Cifras.com.br](https://duckduckgo.com/l/?uddg=${encodeURIComponent(URL_2)}&rut=def)

Letra e acordes da música.

## [Outro site qualquer](https://example.com/cifra)

Não deve entrar.
`

afterEach(() => { vi.unstubAllGlobals() })

describe('decodeResultUrl / normalizeResultUrl', () => {
  test('decodifica o link do DuckDuckGo', () => {
    expect(decodeResultUrl(`https://duckduckgo.com/l/?uddg=${encodeURIComponent(URL_1)}`)).toBe(URL_1)
  })

  test('decodifica o link do Bing', () => {
    expect(decodeResultUrl(`https://www.bing.com/ck/a?u=a1${btoa(URL_1)}`)).toBe(URL_1)
  })

  test('aceita só os sites de cifra supportados', () => {
    expect(normalizeResultUrl(URL_1)).toBe('https://www.cifraclub.com.br/gerson-rufino/eu-so-quero-adorar')
    expect(normalizeResultUrl('https://example.com/cifra')).toBe('')
    expect(normalizeResultUrl('http://www.cifraclub.com.br/musica/')).toBe('')
  })
})

describe('parseSearchResults', () => {
  test('extrai título, link e trecho, descarta sites de fora e repete links', () => {
    const results = parseSearchResults(`${DDG_MARKDOWN}\n## [Repetida](https://duckduckgo.com/l/?uddg=${encodeURIComponent(URL_1)})\n`)
    expect(results).toHaveLength(2)
    expect(results[0]).toMatchObject({ url: 'https://www.cifraclub.com.br/gerson-rufino/eu-so-quero-adorar', title: 'Eu Só Quero Adorar - Gerson Rufino - Cifra Club', site: 'cifraclub.com.br' })
    expect(results[0].snippet).toContain('Aprenda a tocar')
    expect(results[1].site).toBe('cifras.com.br')
  })
})

describe('searchOnline', () => {
  test('busca pelo DuckDuckGo via leitor de páginas', async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, text: async () => DDG_MARKDOWN }))
    vi.stubGlobal('fetch', fetchMock)
    const results = await searchOnline('Eu Só Quero Adorar Gerson Rufino')
    expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(2)
    expect(String(fetchMock.mock.calls[0][0])).toContain('html.duckduckgo.com')
    expect(String(fetchMock.mock.calls[1][0])).toContain('lite.duckduckgo.com')
    expect(results.map((r) => r.url)).toEqual(['https://www.cifraclub.com.br/gerson-rufino/eu-so-quero-adorar', 'https://www.cifras.com.br/musica/teste'])
  })

  test('avisa quando nenhum mecanismo traz cifras', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, text: async () => 'sem resultados' })))
    await expect(searchOnline('teste', 100)).rejects.toThrow(/Não foi possível buscar/)
  })
})

describe('refineQueryWithAI', () => {
  test('usa o modelo local para refinar o termo', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      text: async () => JSON.stringify({ response: 'Eu Só Quero Adorar Gerson Rufino cifra' }),
    }))
    vi.stubGlobal('fetch', fetchMock)
    expect(await refineQueryWithAI('adorar gerson')).toEqual({ query: 'Eu Só Quero Adorar Gerson Rufino cifra', used: true })
    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/generate')
  })

  test('mantém o termo original se a IA falhar', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    expect(await refineQueryWithAI('adorar gerson')).toEqual({ query: 'adorar gerson', used: false })
  })
})

describe('importOnlineResult', () => {
  test('abre a cifra encontrada e devolve a prévia', async () => {
    const html = '<html><body><h1>Teste</h1><p>Tom: A</p><pre><b>A</b> <b>D</b><br>Letra da música bem longa para passar na validação</pre></body></html>'
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, text: async () => html })))
    const result = await importOnlineResult(URL_1)
    expect(result.url).toBe('https://www.cifraclub.com.br/gerson-rufino/eu-so-quero-adorar')
    expect(result.prepared.texto).toContain('Letra da música')
    expect(result.prepared.formato.tom).toBe('A')
  })

  test('preserva vídeo YouTube normalizado na prévia importada', async () => {
    const html = '<html><body><h1>Teste com vídeo</h1><iframe src="https://www.youtube.com/embed/abcdefghijk"></iframe><pre><b>A</b> <b>D</b><br>Letra da música bem longa para passar na validação</pre></body></html>'
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, text: async () => html })))
    const result = await importOnlineResult(URL_1)
    expect(result.prepared.formato.youtube).toBe('https://www.youtube.com/watch?v=abcdefghijk')
    expect(result.prepared.formato.videos).toEqual([
      expect.objectContaining({ url: 'https://www.youtube.com/watch?v=abcdefghijk' }),
    ])
  })

  test('ignora vídeo que não seja YouTube', async () => {
    const html = '<html><body><h1>Teste sem vídeo permitido</h1><iframe src="https://video.example.com/embed/unsafe"></iframe><pre><b>A</b> <b>D</b><br>Letra da música bem longa para passar na validação</pre></body></html>'
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, text: async () => html })))
    const result = await importOnlineResult(URL_1)
    expect(result.prepared.formato.youtube).toBe('')
    expect(result.prepared.formato.videos).toEqual([])
  })
})
