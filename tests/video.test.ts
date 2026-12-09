import { describe, expect, test } from 'vitest'
import { getYouTubeId, isEmbedError, openFloatingVideo, youtubeEmbedUrl } from '../src/lib/video'

describe('getYouTubeId', () => {
  test('reconhece youtu.be com parâmetros', () => {
    expect(getYouTubeId('https://youtu.be/DI9DWJuYiuU?si=ZO4H4wlWezyxhqbJ')).toBe('DI9DWJuYiuU')
  })

  test('reconhece watch, embed, v e shorts', () => {
    expect(getYouTubeId('https://www.youtube.com/watch?v=DI9DWJuYiuU&t=10')).toBe('DI9DWJuYiuU')
    expect(getYouTubeId('https://www.youtube.com/embed/DI9DWJuYiuU')).toBe('DI9DWJuYiuU')
    expect(getYouTubeId('https://www.youtube.com/v/DI9DWJuYiuU')).toBe('DI9DWJuYiuU')
    expect(getYouTubeId('https://www.youtube.com/shorts/DI9DWJuYiuU')).toBe('DI9DWJuYiuU')
  })

  test('ignora links que não são do YouTube ou IDs inválidos', () => {
    expect(getYouTubeId('')).toBeNull()
    expect(getYouTubeId('https://example.com/watch?v=DI9DWJuYiuU')).toBeNull()
    expect(getYouTubeId('https://youtu.be/curto')).toBeNull()
  })
})

describe('youtubeEmbedUrl', () => {
  test('usa domínio sem cookies e preserva a origem', () => {
    const url = youtubeEmbedUrl('DI9DWJuYiuU', 'http://localhost:5173')
    expect(url).toContain('https://www.youtube-nocookie.com/embed/DI9DWJuYiuU')
    expect(url).toContain('autoplay=1')
    expect(url).toContain('origin=' + encodeURIComponent('http://localhost:5173'))
  })
})

describe('isEmbedError', () => {
  test('detecta apenas erros de reprodução do player', () => {
    expect(isEmbedError({ event: 'onError', info: 150 })).toBe(true)
    expect(isEmbedError({ event: 'onError', info: 100 })).toBe(true)
    expect(isEmbedError({ event: 'onError', info: 200 })).toBe(false)
    expect(isEmbedError({ event: 'onStateChange', info: 150 })).toBe(false)
  })
})

describe('openFloatingVideo', () => {
  test('publica o pedido com título e URL', () => {
    let detail: unknown = null
    window.addEventListener('mrq-open-video', (e) => { detail = (e as CustomEvent).detail })
    openFloatingVideo({ title: 'Música', url: 'https://youtu.be/DI9DWJuYiuU' })
    expect(detail).toEqual({ title: 'Música', url: 'https://youtu.be/DI9DWJuYiuU' })
  })
})
