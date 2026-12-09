import { beforeEach, describe, expect, test } from 'vitest'
import { downloadSong, isSongDownloaded, removeDownload } from '../src/lib/songDownload'

const song = { id: 'cifra-offline', title: 'Caminho de Luz', content: '[Verso]\nC' }

beforeEach(() => localStorage.clear())

describe('download offline da cifra', () => {
  test('guarda a cifra e mantém o estado após nova leitura', () => {
    expect(isSongDownloaded(song.id)).toBe(false)
    expect(downloadSong(song)).toBe(true)
    expect(isSongDownloaded(song.id)).toBe(true)
    const saved = JSON.parse(localStorage.getItem('mrqcifras.downloads') || '{}')
    expect(saved[song.id].title).toBe('Caminho de Luz')
    expect(saved[song.id].content).toBe('[Verso]\nC')
  })

  test('remove o download', () => {
    downloadSong(song)
    removeDownload(song.id)
    expect(isSongDownloaded(song.id)).toBe(false)
  })

  test('recusa cifra sem id', () => {
    expect(downloadSong({ ...song, id: '' })).toBe(false)
    expect(localStorage.getItem('mrqcifras.downloads')).toBeNull()
  })
})
