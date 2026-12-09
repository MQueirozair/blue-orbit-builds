// Velocidade do auto-scroll compartilhada entre a cifra e a barra de controle.
import { speedDelay } from './display'

export function scrollDelay(speed: number): number {
  return speedDelay(speed)
}
