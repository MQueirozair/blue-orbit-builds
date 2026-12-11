import { beforeEach, describe, expect, test } from 'vitest'
import { pedalActionFromMidi, pedalStatus, subscribePedal, togglePedal, connectMidiPedal } from '../src/lib/stagePedal'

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

describe('pedal MIDI (Bluetooth/USB)', () => {
  test('nota pressionada vira ação de página', () => {
    expect(pedalActionFromMidi([0x90, 60, 100])).toBe('next')
    expect(pedalActionFromMidi([0x90, 59, 100])).toBe('prev')
    expect(pedalActionFromMidi([0x90, 61, 100])).toBe('toggleChords')
  })

  test('soltar a nota não repete a ação', () => {
    expect(pedalActionFromMidi([0x80, 60, 0])).toBeNull()
    expect(pedalActionFromMidi([0x90, 60, 0])).toBeNull()
    expect(pedalActionFromMidi([0x90, 42, 100])).toBeNull()
  })

  test('pedal que envia control change também funciona', () => {
    expect(pedalActionFromMidi([0xb0, 64, 127])).toBe('next')
    expect(pedalActionFromMidi([0xb0, 67, 127])).toBe('prev')
    expect(pedalActionFromMidi([0xb0, 64, 0])).toBeNull()
    expect(pedalActionFromMidi([0xb0, 7, 127])).toBeNull()
  })

  test('ignora mensagens incompletas ou de outros canais', () => {
    expect(pedalActionFromMidi([0x90])).toBeNull()
    expect(pedalActionFromMidi([])).toBeNull()
    expect(pedalActionFromMidi([0xf8, 0, 0])).toBeNull()
  })

  test('conecta o pedal de verdade e dispara as ações', async () => {
    const input: { onmidimessage: ((event: { data: ArrayLike<number> }) => void) | null } = { onmidimessage: null }
    Object.defineProperty(navigator, 'requestMIDIAccess', {
      configurable: true,
      value: async () => ({ inputs: new Map([['pedal-1', input]]) }),
    })
    const received: string[] = []
    const off = subscribePedal((action) => { if (action) received.push(action) })
    expect(await connectMidiPedal()).toBe('on')
    expect(pedalStatus()).toBe('on')
    input.onmidimessage?.({ data: [0x90, 60, 100] })
    input.onmidimessage?.({ data: [0x90, 59, 100] })
    expect(received).toEqual(['next', 'prev'])
    off()
  })

  test('sem suporte a MIDI devolve erro em vez de fingir conexão', async () => {
    Object.defineProperty(navigator, 'requestMIDIAccess', { configurable: true, value: undefined })
    expect(await connectMidiPedal()).toBe('error')
  })
})
