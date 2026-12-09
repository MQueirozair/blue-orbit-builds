import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { Modal, Textarea } from '../src/components/ui'

describe('Modal', () => {
  let host: HTMLDivElement
  let root: Root

  beforeEach(() => {
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  test('limita a altura ao viewport para que o conteúdo possa rolar', () => {
    act(() => {
      root.render(createElement(Modal, { open: true, onClose: () => undefined, title: 'Teste' },
        createElement('div', { style: { height: '3000px' } }, 'Conteúdo alto')))
    })
    const dialog = host.querySelector<HTMLElement>('[role="dialog"]')!
    expect(dialog.className).toContain('max-h-[calc(100vh-2rem)]')
    expect(dialog.parentElement?.className).toContain('items-center')
  })
})

describe('Textarea', () => {
  let host: HTMLDivElement
  let root: Root

  beforeEach(() => {
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  test('mantém o estilo base quando recebe classes extras', () => {
    act(() => {
      root.render(createElement(Textarea, { 'aria-label': 'Prévia', className: '!min-h-[240px] whitespace-pre font-mono' }))
    })
    const textarea = host.querySelector('textarea')!
    expect(textarea.className).toContain('field')
    expect(textarea.className).toContain('!min-h-[240px]')
  })
})
