import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, test } from 'vitest'
import FloatingVideo from '../src/components/FloatingVideo'
import { openFloatingVideo } from '../src/lib/video'

let root: Root | undefined
let host: HTMLDivElement | undefined

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
})

describe('janela flutuante de vídeo', () => {
  test('abre o player ao receber o pedido e fecha pelo botão', () => {
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    act(() => { root?.render(createElement(FloatingVideo)) })
    expect(host.querySelector('iframe')).toBeNull()

    act(() => { openFloatingVideo({ title: 'Música teste', url: 'https://youtu.be/DI9DWJuYiuU' }) })
    const iframe = host.querySelector('iframe')
    expect(iframe).not.toBeNull()
    expect(iframe?.getAttribute('src')).toContain('youtube-nocookie.com/embed/DI9DWJuYiuU')

    const close = host.querySelector('[aria-label="Fechar vídeo"]') as HTMLButtonElement
    expect(close).not.toBeNull()
    act(() => { close.click() })
    expect(host.querySelector('iframe')).toBeNull()
  })
})
