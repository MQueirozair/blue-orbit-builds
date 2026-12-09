import { describe, expect, test } from 'vitest'
import { cleanLyrics, parsePastedSong, searchCatalog, suggestProgressions } from '../src/lib/tools'
import type { Song } from '../src/lib/types'

const song = (id: string, title: string, artist: string, content = ''): Song => ({
  id, title, artist, key: 'C', genre: '', type: 'normal', status: 'ready',
  timeSignature: '4/4', content, playCount: 0, createdAt: '', updatedAt: '',
})

describe('suggestProgressions', () => {
  test('gera progressões reais em tom maior', () => {
    const result = suggestProgressions('C', 'alegre')
    expect(result[0].name).toBe('I–V–vi–IV')
    expect(result[0].chords).toEqual(['C', 'G', 'Am', 'F'])
  })

  test('respeita tom menor e armadura de bemóis', () => {
    const result = suggestProgressions('Am', 'triste')
    expect(result[0].chords).toEqual(['Am', 'F', 'C', 'G'])
    const flat = suggestProgressions('Eb', 'suave')
    expect(flat[0].chords[0]).toBe('Eb')
  })
})

describe('searchCatalog', () => {
  const songs = [song('1', 'Eis que Estou a Porta', 'Fernandinho', '[Verso]\n  Gm'), song('2', 'Nada Além do Sangue', 'Fernandinho')]

  test('busca por título, artista e conteúdo', () => {
    expect(searchCatalog(songs, 'porta').map((s) => s.id)).toEqual(['1'])
    expect(searchCatalog(songs, 'fernandinho').map((s) => s.id)).toEqual(['1', '2'])
    expect(searchCatalog(songs, 'gm').map((s) => s.id)).toEqual(['1'])
  })

  test('consulta vazia não devolve nada', () => {
    expect(searchCatalog(songs, '   ')).toEqual([])
  })
})

describe('cleanLyrics', () => {
  test('remove espaços finais e linhas em branco excedentes', () => {
    expect(cleanLyrics('  C  \n\n\n\n  texto   \n')).toBe('  C\n\n  texto')
  })
})

describe('parsePastedSong', () => {
  test('cria o input do store a partir de texto colado', () => {
    const parsed = parsePastedSong(' Nova ', ' Artista ', '[Verso]\n  C\n  texto  ', 'G')
    expect(parsed?.title).toBe('Nova')
    expect(parsed?.key).toBe('G')
    expect(parsed?.content).toContain('[Verso]')
    expect(parsePastedSong('', '', 'x')).toBeNull()
  })
})
