import { describe, expect, test } from 'vitest'
import { clamp, endOfVideo, formatTime } from '../src/lib/videoPlayback'

describe('reprodução do carrossel', () => {
  test('formatTime mostra minutos e segundos com zero à esquerda', () => {
    expect(formatTime(75)).toBe('1:15')
    expect(formatTime(6)).toBe('0:06')
    expect(formatTime(0)).toBe('0:00')
  })

  test('formatTime devolve 0:00 para valores inválidos', () => {
    expect(formatTime(Number.NaN)).toBe('0:00')
    expect(formatTime(-1)).toBe('0:00')
  })

  test('modo off para no fim do vídeo', () => {
    expect(endOfVideo(0, 3, 'off')).toEqual({ index: 0, action: 'stop' })
  })

  test('modo repeat reinicia o mesmo vídeo', () => {
    expect(endOfVideo(2, 3, 'repeat')).toEqual({ index: 2, action: 'restart' })
  })

  test('modo auto avança para o próximo vídeo', () => {
    expect(endOfVideo(1, 3, 'auto')).toEqual({ index: 2, action: 'play' })
  })

  test('modo auto volta ao primeiro no fim da lista', () => {
    expect(endOfVideo(2, 3, 'auto')).toEqual({ index: 0, action: 'play' })
  })

  test('lista vazia não produz avanço', () => {
    expect(endOfVideo(0, 0, 'auto')).toEqual({ index: 0, action: 'stop' })
  })

  test('clamp limita o valor aos extremos', () => {
    expect(clamp(5, 1, 10)).toBe(5)
    expect(clamp(-3, 1, 10)).toBe(1)
    expect(clamp(99, 1, 10)).toBe(10)
  })
})
