import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import ChordViewer from '../src/components/ChordViewer'
import type { Song } from '../src/lib/types'

const song: Song = {
  id: 'cifra-harmonia', title: 'Cifra harmônica', artist: '', key: 'C', genre: '', type: 'normal',
  status: 'ready', timeSignature: '4/4', content: '[Verso]\n  C     G\n  letra\n  Am', playCount: 0,
  createdAt: '', updatedAt: '',
}

let root: Root | undefined
let host: HTMLDivElement | undefined

function render() {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => { root?.render(createElement(ChordViewer, { song })) })
}

function click(label: string) {
  const button = host?.querySelector(`[aria-label="${label}"]`) as HTMLElement
  expect(button).toBeTruthy()
  act(() => { button.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
}

beforeEach(() => localStorage.clear())
afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
  localStorage.clear()
})

describe('graus e campo harmônico na cifra', () => {
  test('alterna graus e mostra o campo da tonalidade atual', () => {
    render()
    const chordLine = host?.querySelector('[data-chord-line]') as HTMLElement
    expect(chordLine.textContent?.trim()).toBe('C     G')

    click('Mostrar graus harmônicos')
    expect((host?.querySelector('[data-chord-line]') as HTMLElement).textContent?.trim()).toBe('I     V')

    click('Mostrar campo harmônico')
    const field = host?.querySelector('[aria-label="Campo harmônico"]') as HTMLElement
    expect(field).toBeTruthy()
    expect(field.textContent).toContain('Campo harmônico de C')
    expect(field.textContent).toContain('Bdim')
    expect(field.textContent).toContain('Acordes usados na música')

    click('Mostrar graus harmônicos')
    expect((host?.querySelector('[data-chord-line]') as HTMLElement).textContent?.trim()).toBe('C     G')
  })
})
