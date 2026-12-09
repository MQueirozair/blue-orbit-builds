type CapacitorBridge = {
  isNativePlatform?: () => boolean
  getPlatform?: () => string
}

type CapacitorWindow = { Capacitor?: CapacitorBridge }

/** True quando o bundle está rodando dentro do app instalado (Capacitor), não no navegador. */
export function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false
  const bridge = (window as unknown as CapacitorWindow).Capacitor
  if (!bridge) return false
  if (typeof bridge.isNativePlatform === 'function') return bridge.isNativePlatform()
  const platform = typeof bridge.getPlatform === 'function' ? bridge.getPlatform() : ''
  return platform === 'android' || platform === 'ios'
}

/** Origem pública do site, usada para orientar quem está no app instalado. */
export const SITE_URL = 'https://mrq-cifras.pages.dev'

export const NATIVE_LOGIN_HINT =
  'No app instalado o Google não permite a entrada. Abra o site no navegador para entrar e sincronizar — aqui as cifras continuam salvas neste aparelho.'
