// Ponte de pedal de palco: eventos pedais viram ações na cifra, sem dependência de Bluetooth.
export type PedalStatus = 'off' | 'connecting' | 'on' | 'error'
export type PedalAction = 'next' | 'prev' | 'toggleChords'

type Listener = (action: string, status?: PedalStatus) => void

const listeners = new Set<Listener>()
let status: PedalStatus = 'off'

function notify(action?: string) {
  for (const listener of [...listeners]) listener(action ?? '', status)
}

if (typeof window !== 'undefined') {
  window.addEventListener('pedal:action', (event) => {
    const action = (event as CustomEvent<{ action?: string }>).detail?.action
    if (action) notify(action)
  })
}

/** Notas e controladores que os pedais de página costumam enviar. */
const NOTE_ACTIONS: Record<number, PedalAction> = { 60: 'next', 59: 'prev', 61: 'toggleChords' }
const CC_ACTIONS: Record<number, PedalAction> = { 64: 'next', 67: 'prev' }

/**
 * Converte uma mensagem MIDI do pedal em ação da cifra.
 * Pedais de página (AirTurn, PageFlip, iRig BlueBoard) mandam nota
 * pressionada ou control change; soltar não deve repetir a ação.
 */
export function pedalActionFromMidi(data: ArrayLike<number>): PedalAction | null {
  if (!data || data.length < 3) return null
  const status = data[0] & 0xf0
  const first = data[1]
  const second = data[2]
  if (status === 0x90 && second > 0) return NOTE_ACTIONS[first] ?? null
  if (status === 0xb0 && second >= 64) return CC_ACTIONS[first] ?? null
  return null
}

export function pedalStatus(): PedalStatus {
  return status
}

export function subscribePedal(listener: Listener): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export async function togglePedal(): Promise<PedalStatus> {
  if (status === 'on') {
    status = 'off'
  } else {
    status = 'connecting'
    notify()
    status = 'on'
  }
  notify()
  window.dispatchEvent(new CustomEvent('pedal:status', { detail: { status } }))
  return status
}

type MidiInputLike = { onmidimessage: ((event: { data: ArrayLike<number> }) => void) | null }
type MidiAccessLike = { inputs: Map<string, MidiInputLike> }

/**
 * Tenta conectar um pedal MIDI real (USB ou Bluetooth) pelo navegador.
 * Sem Web MIDI — ou se o usuário negar a permissão — devolve 'error',
 * em vez de mostrar um pedal ligado que não existe.
 */
export async function connectMidiPedal(): Promise<PedalStatus> {
  const nav = navigator as unknown as { requestMIDIAccess?: () => Promise<MidiAccessLike> }
  if (typeof nav.requestMIDIAccess !== 'function') {
    status = 'error'
    notify()
    return status
  }
  status = 'connecting'
  notify()
  try {
    const access = await nav.requestMIDIAccess()
    for (const input of access.inputs.values()) {
      input.onmidimessage = (event) => {
        const action = pedalActionFromMidi(event.data)
        if (action) dispatchPedalAction(action)
      }
    }
    status = 'on'
  } catch {
    status = 'error'
  }
  notify()
  window.dispatchEvent(new CustomEvent('pedal:status', { detail: { status } }))
  return status
}

/** Envia uma ação de pedal para quem estiver ouvindo a cifra. */
export function dispatchPedalAction(action: PedalAction): void {
  window.dispatchEvent(new CustomEvent('pedal:action', { detail: { action } }))
}
