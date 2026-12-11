import { describe, expect, test } from 'vitest'
import {
  TapTempo, buildDeezerSearchUrl, buildGetSongBpmUrl, detectBpmOnline, normalizeBpm,
  parseDeezerBpm, parseDeezerSearch, parseGetSongBpm,
} from '../src/lib/bpm'

describe('normalizeBpm', () => {
  test('arredonda o valor devolvido pela API', () => {
    expect(normalizeBpm(117.1)).toBe(117)
    expect(normalizeBpm(95.04)).toBe(95)
  })

  test('dobra tempos muito lentos e divide os muito rápidos (meio-tempo)', () => {
    expect(normalizeBpm(47)).toBe(94)
    expect(normalizeBpm(240)).toBe(120)
  })

  test('recusa valores inválidos', () => {
    expect(normalizeBpm(0)).toBeNull()
    expect(normalizeBpm(-120)).toBeNull()
    expect(normalizeBpm(Number.NaN)).toBeNull()
    expect(normalizeBpm(undefined)).toBeNull()
    expect(normalizeBpm(9999)).toBeNull()
  })
})

describe('Deezer (grátis, sem chave)', () => {
  test('monta a busca por título e artista com JSONP', () => {
    const url = buildDeezerSearchUrl('Billie Jean', 'Michael Jackson')
    expect(url).toContain('https://api.deezer.com/search?')
    expect(url).toContain('output=jsonp')
    expect(url).toContain('callback=__CALLBACK__')
    expect(url).toContain('Billie%20Jean')
    expect(url).toContain('Michael%20Jackson')
  })

  test('busca sem artista não inclui filtro de artista', () => {
    const url = buildDeezerSearchUrl('Trem-Bala')
    expect(url).not.toContain('artist:')
    expect(url).toContain('Trem-Bala')
  })

  test('extrai a primeira faixa encontrada', () => {
    const found = parseDeezerSearch({ data: [{ id: 4603408, title: 'Billie Jean', artist: { name: 'Michael Jackson' } }] })
    expect(found).toEqual({ id: 4603408, title: 'Billie Jean', artist: 'Michael Jackson' })
  })

  test('devolve null quando a busca não encontra faixas', () => {
    expect(parseDeezerSearch({ data: [] })).toBeNull()
    expect(parseDeezerSearch(null)).toBeNull()
  })

  test('lê o BPM da faixa e recusa 0 (Deezer não sabe o tempo)', () => {
    expect(parseDeezerBpm({ bpm: 117.1 })).toBe(117)
    expect(parseDeezerBpm({ bpm: 0 })).toBeNull()
    expect(parseDeezerBpm({})).toBeNull()
  })
})

describe('GetSongBPM (opcional, com chave grátis)', () => {
  test('monta a URL com a chave e o par título/artista', () => {
    const url = buildGetSongBpmUrl('Perfect', 'Ed Sheeran', 'chave123')
    expect(url).toContain('api.getsongbpm.com')
    expect(url).toContain('api_key=chave123')
    expect(url).toContain('Perfect')
    expect(url).toContain('Ed%20Sheeran')
  })

  test('sem chave não monta URL', () => {
    expect(buildGetSongBpmUrl('Perfect', 'Ed Sheeran', '')).toBeNull()
  })

  test('lê o tempo da resposta', () => {
    expect(parseGetSongBpm({ search: [{ tempo: '95' }] })).toBe(95)
    expect(parseGetSongBpm({ search: [] })).toBeNull()
  })
})

describe('detectBpmOnline', () => {
  test('usa o Deezer: busca a faixa e consulta o BPM pelo id', async () => {
    const requested: string[] = []
    const result = await detectBpmOnline({ title: 'Billie Jean', artist: 'Michael Jackson' }, {
      request: async (url) => {
        requested.push(url)
        if (url.includes('/search')) return { data: [{ id: 4603408, title: 'Billie Jean', artist: { name: 'Michael Jackson' } }] }
        return { bpm: 117.1 }
      },
    })
    expect(result).toEqual({ bpm: 117, source: 'deezer', trackTitle: 'Billie Jean', trackArtist: 'Michael Jackson' })
    expect(requested[1]).toContain('/track/4603408')
  })

  test('cai para o GetSongBPM quando o Deezer não tem o BPM e há chave', async () => {
    const result = await detectBpmOnline({ title: 'Oceanos', artist: 'Ana Nóbrega' }, {
      getSongBpmKey: 'chave',
      request: async (url) => {
        if (url.includes('deezer.com/search')) return { data: [{ id: 4304472142, title: 'Oceanos', artist: { name: 'Ana Nóbrega' } }] }
        if (url.includes('deezer.com/track')) return { bpm: 0 }
        return { search: [{ tempo: '72' }] }
      },
    })
    expect(result).toEqual({ bpm: 72, source: 'getsongbpm', trackTitle: 'Oceanos', trackArtist: 'Ana Nóbrega' })
  })

  test('tenta as próximas faixas quando a primeira está sem BPM', async () => {
    const result = await detectBpmOnline({ title: 'Oceanos', artist: 'Ana Nóbrega' }, {
      request: async (url) => {
        if (url.includes('deezer.com/search')) {
          return { data: [
            { id: 1, title: 'Oceanos (Ao Vivo)', artist: { name: 'Ana Nóbrega' } },
            { id: 2, title: 'Oceanos', artist: { name: 'Ana Nóbrega' } },
          ] }
        }
        if (url.includes('/track/1')) return { bpm: 0 }
        return { bpm: 72.2 }
      },
    })
    expect(result).toMatchObject({ bpm: 72, source: 'deezer', trackTitle: 'Oceanos' })
  })

  test('prefere a faixa com título e artista exatos em vez de cover', async () => {
    const result = await detectBpmOnline({ title: 'Billie Jean', artist: 'Michael Jackson' }, {
      request: async (url) => {
        if (url.includes('deezer.com/search')) {
          return { data: [
            { id: 10, title: 'Billie Jean', artist: { name: 'Tributo Pop' } },
            { id: 11, title: 'Billie Jean', artist: { name: 'Michael Jackson' } },
          ] }
        }
        if (url.includes('/track/10')) return { bpm: 100 }
        return { bpm: 117 }
      },
    })
    expect(result).toMatchObject({ bpm: 117, trackArtist: 'Michael Jackson' })
  })

  test('devolve null quando nenhuma fonte conhece o tempo', async () => {
    const result = await detectBpmOnline({ title: 'Música desconhecida' }, {
      request: async (url) => (url.includes('/search') ? { data: [{ id: 1, title: 'X' }] } : { bpm: 0 }),
    })
    expect(result).toBeNull()
  })

  test('exige título para buscar', async () => {
    await expect(detectBpmOnline({ title: '   ' }, { request: async () => null })).rejects.toThrow('título')
  })

  test('avisa quando todas as consultas falham (sem internet)', async () => {
    await expect(detectBpmOnline({ title: 'Perfect' }, { request: async () => { throw new Error('offline') } }))
      .rejects.toThrow('internet')
  })
})

describe('TapTempo', () => {
  test('calcula o BPM pela média dos cliques', () => {
    const tap = new TapTempo()
    ;[0, 500, 1000, 1500].forEach((ms) => tap.tap(ms))
    const state = tap.tap(2000)
    expect(state.bpm).toBe(120)
    expect(state.taps).toBe(5)
    expect(state.confident).toBe(true)
  })

  test('ignora clique duplo acidental muito próximo', () => {
    const tap = new TapTempo()
    tap.tap(0)
    tap.tap(500)
    const state = tap.tap(520)
    expect(state.taps).toBe(2)
  })

  test('recomeça depois de uma pausa longa', () => {
    const tap = new TapTempo()
    tap.tap(0)
    tap.tap(500)
    const state = tap.tap(5000)
    expect(state.taps).toBe(1)
    expect(state.bpm).toBeNull()
  })

  test('usa a mediana para resistir a um clique fora do ritmo', () => {
    const tap = new TapTempo()
    ;[0, 500, 1000, 1600, 2000].forEach((ms) => tap.tap(ms))
    const state = tap.tap(2500)
    expect(state.bpm).toBe(120)
    expect(state.confident).toBe(true)
  })

  test('reset zera os cliques', () => {
    const tap = new TapTempo()
    tap.tap(0)
    tap.tap(500)
    tap.reset()
    expect(tap.tap(1000).taps).toBe(1)
  })
})
