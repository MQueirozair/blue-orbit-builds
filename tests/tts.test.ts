import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import {
  ttsSupported, getVoices, pickPortugueseVoice, createUtterance, speakText,
  cancelSpeech, pauseSpeech, resumeSpeech, isSpeaking, isPaused, verseOffsets, verseAtOffset,
} from '../src/lib/tts'

describe('tts', () => {
  beforeEach(() => {
    // remove any speechSynthesis from jsdom
    delete (window as any).speechSynthesis
    delete (window as any).SpeechSynthesisUtterance
  })
  afterEach(() => {
    delete (window as any).speechSynthesis
    delete (window as any).SpeechSynthesisUtterance
  })

  test('ttsSupported false sem speechSynthesis', () => {
    expect(ttsSupported()).toBe(false)
  })
  test('getVoices vazio sem suporte', () => {
    expect(getVoices()).toEqual([])
  })
  test('pickPortugueseVoice null sem vozes', () => {
    expect(pickPortugueseVoice([])).toBeNull()
  })
  test('pickPortugueseVoice prefere pt-BR', () => {
    const voices = [
      { name: 'English', lang: 'en-US', voiceURI: 'en' } as any,
      { name: 'Portugues BR', lang: 'pt-BR', voiceURI: 'ptbr' } as any,
      { name: 'Portugues PT', lang: 'pt-PT', voiceURI: 'ptpt' } as any,
    ]
    expect(pickPortugueseVoice(voices as any)?.voiceURI).toBe('ptbr')
  })
  test('speakText retorna null sem suporte', () => {
    expect(speakText('olá')).toBeNull()
  })
  test('verseOffsets e verseAtOffset', () => {
    const vs = [{ verse: 1, text: 'abc' }, { verse: 2, text: 'def' }]
    const offs = verseOffsets(vs)
    expect(offs).toHaveLength(2)
    expect(verseAtOffset(offs, 0)).toBe(1)
    expect(verseAtOffset(offs, offs[1].start)).toBe(2)
    expect(verseAtOffset([], 0)).toBeNull()
  })

  test('com speechSynthesis mockado, speak chama speak e retorna utterance', () => {
    const speak = vi.fn()
    const cancel = vi.fn()
    const u = { text: '', voice: null, rate: 1, pitch: 1, volume: 1, lang: '', onboundary: null, onstart: null, onend: null, onerror: null }
    function Ctor(text: string) { (u as any).text = text; return u }
    ;(window as any).SpeechSynthesisUtterance = Ctor
    ;(window as any).speechSynthesis = { speak, cancel, pause: vi.fn(), resume: vi.fn(), getVoices: () => [], speaking: false, paused: false }
    expect(ttsSupported()).toBe(true)
    const res = speakText('Olá mundo', { rate: 1.5 })
    expect(speak).toHaveBeenCalled()
    expect(res).toBe(u)
    expect(u.rate).toBe(1.5)
    cancelSpeech()
    expect(cancel).toHaveBeenCalled()
    pauseSpeech(); resumeSpeech()
    expect(isSpeaking()).toBe(false)
    expect(isPaused()).toBe(false)
  })
})
