import { readFileSync } from 'node:fs'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, test } from 'vitest'
import ChordSheet from '../src/components/ChordSheet'
import { parseSheet } from '../src/lib/chords'
import { SHEET_COLORS, sheetHtml, sheetLineColor, sheetTextSegments } from '../src/lib/sheetRender'

let root: Root | undefined
let host: HTMLDivElement | undefined

function mount(content: string, colors?: Parameters<typeof sheetLineColor>[1]) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => { root?.render(createElement(ChordSheet, { content, colors, ariaLabel: 'Cifra' })) })
}

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
})

describe('paleta única da cifra', () => {
  test('usa verde na seção, laranja nos acordes e branco na letra', () => {
    expect(SHEET_COLORS.section).toBe('#4ade80')
    expect(SHEET_COLORS.chord).toBe('#fb923c')
    expect(SHEET_COLORS.text).toBe('#FFFFFF')
    const lines = parseSheet('[Intro]\n  Bm  G6  D\n  Um caminho')
    expect(sheetLineColor(lines[0])).toBe('#4ade80')
    expect(sheetLineColor(lines[1])).toBe('#fb923c')
    expect(sheetLineColor(lines[2])).toBe('#FFFFFF')
    expect(sheetTextSegments('Um caminho')[0].color).toBe('#FFFFFF')
  })

  test('mantém as cores das marcações e aplica a cor padrão ao texto simples', () => {
    const segments = sheetTextSegments('letra {vermelho} (amarelo) <tab> *voz*')
    expect(segments.map((segment) => segment.color)).toEqual([
      '#FFFFFF', '#f87171', '#FFFFFF', '#fde047', '#FFFFFF', '#38bdf8', '#FFFFFF', '#d8b4fe',
    ])
    expect(segments[segments.length - 1].bold).toBe(true)
  })

  test('gera HTML de impressão com a mesma paleta', () => {
    const html = sheetHtml('[Intro]\n  Bm G6 D\n  Um caminho')
    expect(html).toContain('color:#4ade80')
    expect(html).toContain('color:#fb923c')
    expect(html).toContain('color:#FFFFFF')
    expect(html).not.toContain('<div class="line" color')
  })

  test('renderiza seção verde, acordes laranja e letra branca no caminho compartilhado', () => {
    mount('[Intro]\n  Bm  G6  D\n  Um caminho')
    const sheet = host?.querySelector('[aria-label="Cifra"]') as HTMLElement
    const section = sheet.querySelectorAll('[data-sheet-line]')[0] as HTMLElement
    const chord = sheet.querySelector('[data-chord-line]') as HTMLElement
    const lyric = sheet.querySelector('[data-colored-line] span') as HTMLElement
    expect(section.textContent).toBe('[Intro]')
    expect(section.style.color).toBe('rgb(74, 222, 128)')
    expect(chord.style.color).toBe('rgb(251, 146, 60)')
    expect(chord.textContent).toContain('Bm')
    expect(chord.textContent).toContain('G6')
    expect(chord.textContent).toContain('D')
    expect(lyric.textContent).toBe('Um caminho')
    expect(lyric.style.color).toBe('rgb(255, 255, 255)')
  })

  test('aceita sobrescrever cores sem mudar os valores padrão', () => {
    mount('[Intro]\n  Bm G6 D\n  Um caminho', { chord: '#112233', text: '#010203' })
    const sheet = host?.querySelector('[aria-label="Cifra"]') as HTMLElement
    expect((sheet.querySelector('[data-chord-line]') as HTMLElement).style.color).toBe('rgb(17, 34, 51)')
    expect((sheet.querySelector('[data-colored-line] span') as HTMLElement).style.color).toBe('rgb(1, 2, 3)')
    expect(SHEET_COLORS.chord).toBe('#fb923c')
  })

  test('colore marcações de colchete, chave e parêntese na cifra', () => {
    expect(sheetTextSegments('[verde] {vermelho} (amarelo)').map((segment) => segment.color)).toEqual([
      '#4ade80', '#FFFFFF', '#f87171', '#FFFFFF', '#fde047',
    ])
  })

  test('observação com ; fica cinza claro e itálica', () => {
    expect(sheetLineColor({ kind: 'lyric', text: '; observação', chords: [] })).toBe('#D1D5DB')
    expect(sheetTextSegments('; observação')).toEqual([
      { text: 'observação', color: '#D1D5DB', italic: true },
    ])
    expect(sheetHtml('; observação')).toContain('color:#D1D5DB')
    expect(sheetHtml('; observação')).toContain('font-style:italic')
    mount('; observação')
    const sheet = host?.querySelector('[aria-label="Cifra"]') as HTMLElement
    const note = sheet.querySelector('[data-colored-line] span') as HTMLElement
    expect(note.textContent).toBe('observação')
    expect(note.style.color).toBe('rgb(209, 213, 219)')
    expect(note.style.fontStyle).toBe('italic')
  })

  test('acordes como D7M ficam laranja e letras começadas com A ou E ficam brancas', () => {
    mount('  D7M  A7M\nAmor E Eterno')
    const sheet = host?.querySelector('[aria-label="Cifra"]') as HTMLElement
    const chord = sheet.querySelector('[data-chord-line]') as HTMLElement
    expect(chord.textContent).toContain('D7M')
    expect(chord.textContent).toContain('A7M')
    expect(chord.style.color).toBe('rgb(251, 146, 60)')
    expect([...chord.querySelectorAll('.chord-token')].map((token) => token.textContent)).toEqual(['D7M', 'A7M'])
    const lyric = sheet.querySelector('[data-colored-line]') as HTMLElement
    expect(lyric.textContent).toBe('Amor E Eterno')
    expect(lyric.style.color).toBe('rgb(255, 255, 255)')
  })

  test('tokens de acorde herdam o laranja padrão em todo o app', () => {
    const css = readFileSync('src/styles.css', 'utf8')
    const rule = css.match(/\.chord-token\s*\{[^}]*\}/)?.[0]
    expect(rule).toBeTruthy()
    expect(rule).toContain('color: inherit')
    expect(css).not.toContain('.sheet-print .chord-sheet * { color: #000 !important; }')

    const style = document.createElement('style')
    style.textContent = rule ?? ''
    document.head.appendChild(style)
    try {
      mount('  D7M  A7M')
      const sheet = host?.querySelector('[aria-label="Cifra"]') as HTMLElement
      const token = sheet.querySelector('.chord-token') as HTMLElement
      expect(['inherit', 'rgb(251, 146, 60)']).toContain(window.getComputedStyle(token).color)
      expect((token.parentElement as HTMLElement).style.color).toBe('rgb(251, 146, 60)')
    } finally {
      style.remove()
    }
  })
})
