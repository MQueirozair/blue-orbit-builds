import { afterEach, describe, expect, test, vi } from 'vitest'
import {
  fetchImportedPage, isChordLine, normalizeText, parseImportedHtml, parseImportedMarkdown,
  parseImportedPage, prepareChordText, validateImportUrl, videosFromHtml, youtubeUrl,
} from '../src/lib/importLink'

afterEach(() => { vi.unstubAllGlobals() })

describe('validateImportUrl', () => {
  test('aceita HTTPS dos três sites e rejeita o resto', () => {
    expect(validateImportUrl('https://www.cifraclub.com.br/fernandinho/galileu/#x').href)
      .toBe('https://www.cifraclub.com.br/fernandinho/galileu/')
    expect(validateImportUrl('https://cifras.com.br/musica').hostname).toBe('cifras.com.br')
    expect(validateImportUrl('https://pt.bananacifras.com/cifra').hostname).toBe('pt.bananacifras.com')
    expect(() => validateImportUrl('http://cifraclub.com.br/x')).toThrow(/HTTPS/)
    expect(() => validateImportUrl('https://example.com/x')).toThrow(/três sites/)
    expect(() => validateImportUrl('https://user@www.cifraclub.com.br/x')).toThrow(/sem usuário/)
    expect(() => validateImportUrl('não é link')).toThrow(/Link inválido/)
  })
})

describe('prepareChordText', () => {
  test('extrai título, artista, tom e capotraste do cabeçalho', () => {
    const raw = 'Cifra Club\nGalileu\nFernandinho\nTom: A\nCapotraste: 2\n  A   Bm\n  Letra um\nInformações da música'
    const result = prepareChordText(raw)
    expect(result.formato.tipo).toBe('Cifra Club')
    expect(result.formato.titulo).toBe('Galileu')
    expect(result.formato.artista).toBe('Fernandinho')
    expect(result.formato.tom).toBe('A')
    expect(result.formato.capo).toBe(2)
    expect(result.texto).toContain('  A   Bm')
    expect(result.texto).not.toContain('Informações da música')
  })

  test('com força preserva colagem sem marca de site', () => {
    expect(prepareChordText('[Verso]\nC G\nLetra').texto).toBe('')
    expect(prepareChordText('[Verso]\nC G\nLetra', true).texto).toBe('[Verso]\nC G\nLetra')
    expect(isChordLine('C G')).toBe(true)
    expect(isChordLine('Letra da música')).toBe(false)
    expect(normalizeText('\r\n\r\nC\r\n')).toBe('C')
  })
})

describe('youtubeUrl', () => {
  test('normaliza watch, youtu.be, embed e shorts; rejeita links comuns', () => {
    expect(youtubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=30s')).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=30s')
    expect(youtubeUrl('https://youtu.be/dQw4w9WgXcQ')).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
    expect(youtubeUrl('https://www.youtube.com/embed/dQw4w9WgXcQ')).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
    expect(youtubeUrl('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
    expect(youtubeUrl('https://example.com/video')).toBe('')
  })

  test('encontra e deduplica vídeos no HTML sem executar scripts', () => {
    const html = '<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>'
      + '<meta property="og:video" content="https://youtu.be/dQw4w9WgXcQ">'
      + '<a href="https://www.youtube.com/watch?v=abcdefghijk">vídeo</a>'
    const videos = videosFromHtml(html)
    expect(videos).toHaveLength(2)
    expect(videos[0].url).toContain('dQw4w9WgXcQ')
    expect(videos[1].url).toContain('abcdefghijk')
  })
})

describe('parseImportedHtml', () => {
  test('lê o bloco de cifra, título, artista e tom', () => {
    const html = '<html><body><h1>Galileu</h1><h2 itemprop="byArtist">Fernandinho</h2>'
      + '<p>Tom: A &nbsp; Capotraste: 2</p><pre><b>A</b>   <b>Bm</b><br>Letra um<br><br>[Refrão]<br><b>C</b>  <b>G</b><br>Letra dois</pre>'
      + '<a href="https://youtube.com/watch?v=abcdefghijk">Vídeo</a></body></html>'
    const result = parseImportedHtml(html, 'https://www.cifraclub.com.br/fernandinho/galileu/')
    expect(result.formato.titulo).toBe('Galileu')
    expect(result.formato.artista).toBe('Fernandinho')
    expect(result.formato.tom).toBe('A')
    expect(result.formato.capo).toBe(2)
    expect(result.texto).toContain('[Refrão]')
    expect(result.texto).toContain('Letra dois')
    expect(result.formato.youtube ?? '').toContain('abcdefghijk')
  })

  test('falha com mensagem clara quando não há bloco confiável', () => {
    expect(() => parseImportedHtml('<html><body><p>sem cifra</p></body></html>')).toThrow(/bloco de cifra/)
  })
})

const JINA_PAGE = [
  'Title: Algo Novo (part. Lukas Agustinho) - Kemuel - Cifra Club',
  '',
  'URL Source: https://www.cifraclub.com.br/coral-kemuel/algo-novo-part-lukas-agustinho/',
  '',
  'Markdown Content:',
  '## Menu de versões da cifra',
  '',
  'Tom:',
  '',
  '[Primeira Parte]',
  '',
  '**D9**  Vem me visitar hoje aqui Quero conhecer mais de ti',
  '',
  ' **A4** **Bm7** **G9** Espírito, vem, Espírito, vem',
  '',
  '[Refrão]',
  '',
  '**G** **D** **Em** **C** Aleluia',
].join('\n')

describe('parseImportedMarkdown', () => {
  test('converte o markdown do Jina em cifra, título e artista', () => {
    const result = parseImportedMarkdown(JINA_PAGE, 'https://www.cifraclub.com.br/coral-kemuel/algo-novo-part-lukas-agustinho/')
    expect(result.formato.titulo).toBe('Algo Novo (part. Lukas Agustinho)')
    expect(result.formato.artista).toBe('Kemuel')
    expect(result.formato.fonte).toBe('cifraclub.com.br')
    expect(result.texto).toContain('[Primeira Parte]')
    expect(result.texto).toContain('D9')
    expect(result.texto).toContain('Vem me visitar hoje aqui')
    expect(result.texto).toContain('A4 Bm7 G9')
    expect(result.texto).toContain('[Refrão]')
    expect(result.texto).not.toContain('Menu de versões')
    expect(result.texto).not.toContain('**')
  })

  test('parseImportedPage reconhece markdown e HTML', () => {
    expect(parseImportedPage(JINA_PAGE).texto).toContain('D9')
    expect(parseImportedPage('<pre><b>C</b> <b>G</b><br>Letra da música bem longa para passar na validação</pre>').texto).toContain('Letra da música')
  })
})

describe('fetchImportedPage', () => {
  test('usa o Jina primeiro e aceita o markdown da cifra', async () => {
    const calls: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      calls.push(url)
      if (calls.length === 1) return { ok: true, status: 200, text: async () => JINA_PAGE }
      return { ok: false, status: 503, text: async () => '' }
    }))
    const result = await fetchImportedPage('https://www.cifraclub.com.br/x/y')
    expect(result.url).toBe('https://www.cifraclub.com.br/x/y')
    expect(result.html).toContain('Markdown Content:')
    expect(calls).toHaveLength(1)
    expect(calls[0]).toContain('r.jina.ai')
  })

  test('pede HTML ao Jina primeiro para trazer tom e vídeo', async () => {
    const calls: { url: string; init?: RequestInit }[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, init })
      if (calls.length === 1) return {
        ok: true, status: 200,
        text: async () => '<html><body><h1>Teste</h1><p>Tom: A</p><pre><b>A</b> <b>D</b><br>Letra da música bem longa para passar na validação</pre></body></html>',
      }
      return { ok: false, status: 503, text: async () => '' }
    }))
    const result = await fetchImportedPage('https://www.cifraclub.com.br/x/y')
    expect(result.html).toContain('<pre')
    expect(calls[0].url).toContain('r.jina.ai')
    expect(calls[0].init?.headers).toEqual({ 'x-respond-with': 'html' })
  })

  test('descarta resposta 200 que não é cifra e tenta o próximo proxy', async () => {
    const calls: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      calls.push(url)
      if (calls.length === 1) return { ok: true, status: 200, text: async () => '<HTML><TITLE>Access Denied</TITLE></HTML>' }
      return { ok: true, status: 200, text: async () => JINA_PAGE }
    }))
    const result = await fetchImportedPage('https://www.cifraclub.com.br/x/y')
    expect(result.html).toContain('Markdown Content:')
    expect(calls).toHaveLength(2)
  })

  test('orienta a colagem quando todos os proxies falham', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 500, text: async () => '' })))
    await expect(fetchImportedPage('https://www.cifraclub.com.br/x/y', 1200)).rejects.toThrow(/Preparar colagem/)
  })
})
