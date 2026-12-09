// Transições de reprodução e formatação de tempo, sem depender do player.
import type { LoopMode } from './videoCarousel'

export type EndAction = 'play' | 'restart' | 'stop'

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const total = Math.floor(seconds)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, value))
}

export function endOfVideo(index: number, count: number, mode: LoopMode): { index: number; action: EndAction } {
  if (count <= 0) return { index, action: 'stop' }
  const current = ((index % count) + count) % count
  if (mode === 'repeat') return { index: current, action: 'restart' }
  if (mode === 'auto') return { index: (current + 1) % count, action: 'play' }
  return { index: current, action: 'stop' }
}
