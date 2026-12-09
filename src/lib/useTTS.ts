import { useCallback, useEffect, useState } from 'react'
import {
  ttsSupported, getVoices, pickPortugueseVoice, speakText, cancelSpeech, pauseSpeech, resumeSpeech,
  type SpeakOptions,
} from './tts'

export interface UseTTSResult {
  supported: boolean
  speaking: boolean
  paused: boolean
  voices: SpeechSynthesisVoice[]
  voice: SpeechSynthesisVoice | null
  setVoice: (v: SpeechSynthesisVoice | null) => void
  rate: number
  setRate: (n: number) => void
  speak: (text: string, opts?: Omit<SpeakOptions, 'voice' | 'rate'>) => void
  pause: () => void
  resume: () => void
  cancel: () => void
}

export function useTTS(): UseTTSResult {
  const [supported] = useState<boolean>(() => ttsSupported())
  const [speaking, setSpeaking] = useState(false)
  const [paused, setPaused] = useState(false)
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null)
  const [rate, setRate] = useState(1)

  useEffect(() => {
    if (!supported) return
    const load = () => {
      const v = getVoices()
      setVoices(v)
      setVoice((prev) => prev ?? pickPortugueseVoice(v))
    }
    load()
    const s = (window as any).speechSynthesis
    if (s) s.onvoiceschanged = load
    return () => { if (s) s.onvoiceschanged = null }
  }, [supported])

  const speak = useCallback((text: string, opts?: Omit<SpeakOptions, 'voice' | 'rate'>) => {
    if (!supported || !text.trim()) return
    setSpeaking(true)
    setPaused(false)
    speakText(text, {
      ...opts,
      voice,
      rate,
      onEnd: () => { setSpeaking(false); setPaused(false); opts?.onEnd?.() },
      onError: (e) => { setSpeaking(false); setPaused(false); opts?.onError?.(e) },
    })
  }, [supported, voice, rate])

  const pause = useCallback(() => { pauseSpeech(); setPaused(true) }, [])
  const resume = useCallback(() => { resumeSpeech(); setPaused(false) }, [])
  const cancel = useCallback(() => { cancelSpeech(); setSpeaking(false); setPaused(false) }, [])

  return { supported, speaking, paused, voices, voice, setVoice, rate, setRate, speak, pause, resume, cancel }
}
