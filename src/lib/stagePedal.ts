// Ponte de pedal de palco: eventos pedais viram ações na cifra, sem dependência de Bluetooth.
export type PedalStatus = 'off' | 'connecting' | 'on' | 'error'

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
