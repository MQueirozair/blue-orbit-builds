import { beforeEach, describe, expect, test } from 'vitest'
import { pedalStatus, subscribePedal, togglePedal } from '../src/lib/stagePedal'

beforeEach(() => localStorage.clear())

describe('pedal de palco', () => {
  test('recebe ações do pedal e para de receber após unsubscribe', () => {
    const received: string[] = []
    const unsubscribe = subscribePedal((action) => received.push(action))
    window.dispatchEvent(new CustomEvent('pedal:action', { detail: { action: 'next' } }))
    expect(received).toEqual(['next'])
    unsubscribe()
    window.dispatchEvent(new CustomEvent('pedal:action', { detail: { action: 'prev' } }))
    expect(received).toEqual(['next'])
  })

  test('liga e desliga alternando o estado', async () => {
    expect(pedalStatus()).toBe('off')
    expect(await togglePedal()).toBe('on')
    expect(pedalStatus()).toBe('on')
    expect(await togglePedal()).toBe('off')
    expect(pedalStatus()).toBe('off')
  })

  test('notifica a mudança de estado', async () => {
    const statuses: string[] = []
    const unsubscribe = subscribePedal((_action, status) => { if (status) statuses.push(status) })
    await togglePedal()
    unsubscribe()
    expect(statuses).toContain('on')
  })
})
