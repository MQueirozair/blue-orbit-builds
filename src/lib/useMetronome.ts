// Metrônomo audível compartilhado: um pulso curto por batida, sem dependência externa.
import { useEffect, useRef } from 'react'

export function useMetronome(bpm: number | undefined, enabled: boolean) {
  const audioRef = useRef<AudioContext | null>(null)

  useEffect(() => {
    if (!enabled || bpm === undefined || !Number.isFinite(bpm) || bpm <= 0 || typeof AudioContext === 'undefined') return
    const ctx = audioRef.current ?? new AudioContext()
    audioRef.current = ctx
    const beat = () => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain); gain.connect(ctx.destination)
      osc.frequency.value = 880
      gain.gain.setValueAtTime(0.03, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.06)
      osc.start(); osc.stop(ctx.currentTime + 0.07)
    }
    beat()
    const id = window.setInterval(beat, 60000 / bpm)
    return () => window.clearInterval(id)
  }, [bpm, enabled])

  useEffect(() => () => { void audioRef.current?.close() }, [])
}
