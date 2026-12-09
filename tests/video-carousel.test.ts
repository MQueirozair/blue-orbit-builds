import { describe, expect, test } from 'vitest'
import {
  createLoop, deleteLoop, loadLoops, loopsStorageKey, loopAt, normalizeLoops, saveLoops,
  type StorageLike, type VideoLoop,
} from '../src/lib/videoCarousel'

function fakeStorage(initial: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  return {
    data: { ...initial },
    getItem(key: string) { return this.data[key] ?? null },
    setItem(key: string, value: string) { this.data[key] = value },
  }
}

describe('loops do carrossel de vídeos', () => {
  test('chave de storage é por ID do vídeo', () => {
    expect(loopsStorageKey('abc123')).toBe('video_loops_abc123')
  })

  test('storage corrompido é ignorado sem lançar', () => {
    const storage = fakeStorage({ [loopsStorageKey('abc')]: '{quebrado' })
    expect(loadLoops('abc', storage)).toEqual([])
    expect(normalizeLoops([{ id: 1, start: 2, end: 1, label: 'invalido' }])).toEqual([])
    expect(normalizeLoops([{ id: 1, start: 0, end: Number.NaN, label: 'nan' }])).toEqual([])
  })

  test('saveLoops e loadLoops preservam loops separados por vídeo', () => {
    const storage = fakeStorage()
    const first: VideoLoop[] = [{ id: 1, start: 10, end: 20, label: 'Trecho 1' }]
    const second: VideoLoop[] = [{ id: 2, start: 5, end: 8, label: 'Intro', sectionKey: 'Intro#1' }]
    saveLoops('video-a', first, storage)
    saveLoops('video-b', second, storage)
    expect(loadLoops('video-a', storage)).toEqual(first)
    expect(loadLoops('video-b', storage)).toEqual(second)
  })

  test('createLoop recusa trecho sem duração positiva', () => {
    const existing: VideoLoop[] = [{ id: 1, start: 1, end: 2, label: 'Trecho 1' }]
    expect(createLoop(existing, 5, 5)).toEqual(existing)
    expect(createLoop(existing, 8, 4)).toEqual(existing)
  })

  test('createLoop numera o rótulo e preserva seção quando informada', () => {
    const existing: VideoLoop[] = [{ id: 1, start: 1, end: 2, label: 'Trecho 1' }]
    expect(createLoop(existing, 10, 12, { id: 2 })).toEqual([
      existing[0], { id: 2, start: 10, end: 12, label: 'Trecho 2' },
    ])
    expect(createLoop([], 3, 7, { id: 9, label: 'Refrão', sectionKey: 'Refrão#1' })).toEqual([
      { id: 9, start: 3, end: 7, label: 'Refrão', sectionKey: 'Refrão#1' },
    ])
  })

  test('deleteLoop remove apenas o trecho escolhido', () => {
    const loops: VideoLoop[] = [
      { id: 1, start: 1, end: 2, label: 'Trecho 1' },
      { id: 2, start: 3, end: 4, label: 'Trecho 2' },
    ]
    expect(deleteLoop(loops, 1)).toEqual([loops[1]])
  })

  test('loopAt encontra o intervalo ativo com fim exclusivo', () => {
    const loops: VideoLoop[] = [{ id: 1, start: 10, end: 20, label: 'Trecho 1' }]
    expect(loopAt(loops, 9)).toBeUndefined()
    expect(loopAt(loops, 10)).toBe(loops[0])
    expect(loopAt(loops, 19.9)).toBe(loops[0])
    expect(loopAt(loops, 20)).toBeUndefined()
  })
})
