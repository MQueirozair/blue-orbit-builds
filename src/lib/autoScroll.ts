// Velocidade do auto-scroll compartilhada entre a cifra e a barra de controle.
import { speedDelay } from './display'

export function scrollDelay(speed: number): number {
  return speedDelay(speed)
}

/**
 * O auto-scroll deve valer na leitura normal e no palco. Antes ele só
 * rodava no modo palco, e o botão do leitor ligava sem rolar nada.
 */
export function autoScrollAllowed(mode: 'reading' | 'performance', enabled: boolean, on: boolean): boolean {
  return (mode === 'reading' || mode === 'performance') && enabled && on
}

/** Próxima posição do scroll, voltando ao topo ao chegar no fim. */
export function nextScrollTop(top: number, max: number, step = 8): number {
  if (max <= 0) return top
  return top + step >= max ? 0 : top + step
}
