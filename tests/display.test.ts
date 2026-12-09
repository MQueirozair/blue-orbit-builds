import { describe, expect, test } from 'vitest'
import { clampFontSize, renderColoredText, speedDelay, speedEmoji } from '../src/lib/display'

describe('exibição da cifra', () => {
  test('renderiza marcações de cor e negrito sem os delimitadores', () => {
    expect(renderColoredText('a {RED} b (YELLOW) c <BLUE> d *BOLD* e')).toEqual([
      { text: 'a ' },
      { text: 'RED', color: '#f87171' },
      { text: ' b ' },
      { text: 'YELLOW', color: '#fde047' },
      { text: ' c ' },
      { text: 'BLUE', color: '#38bdf8' },
      { text: ' d ' },
      { text: 'BOLD', color: '#d8b4fe', bold: true },
      { text: ' e' },
    ])
  })

  test('usa as cores configuradas para tablatura e segunda voz', () => {
    expect(renderColoredText('<TAB> *VOZ*', { tab: '#123456', secondVoice: '#654321' })).toEqual([
      { text: 'TAB', color: '#123456' },
      { text: ' ' },
      { text: 'VOZ', color: '#654321', bold: true },
    ])
  })

  test('texto sem marcação vira um único segmento', () => {
    expect(renderColoredText('letra simples')).toEqual([{ text: 'letra simples' }])
  })

  test('limita o tamanho da fonte entre 10 e 48 pixels', () => {
    expect(clampFontSize(4)).toBe(10)
    expect(clampFontSize(99)).toBe(48)
    expect(clampFontSize(18)).toBe(18)
  })

  test('velocidades tem emoji e atraso decrescente', () => {
    expect(speedEmoji(1)).toBe('🐢')
    expect(speedEmoji(4)).toBe('🚶‍♂️')
    expect(speedEmoji(8)).toBe('⚡')
    expect(speedDelay(1)).toBe(200)
    expect(speedDelay(8)).toBe(10)
    expect(speedDelay(1) > speedDelay(8)).toBe(true)
  })
})
