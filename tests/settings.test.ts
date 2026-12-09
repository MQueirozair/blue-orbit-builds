import { beforeEach, describe, expect, test } from 'vitest'
import {
  DEFAULT_SETTINGS, loadSettings, mergeSettings, parseSettings, resetSettings, saveSettings, updateSettings,
} from '../src/lib/settings'

function memory() {
  const data = new Map<string, string>()
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v) },
    removeItem: (k: string) => { data.delete(k) },
  }
}

beforeEach(() => localStorage.clear())

describe('mergeSettings', () => {
  test('preenche campos ausentes com os padrões', () => {
    const merged = mergeSettings({ theme: 'light', fontSize: 24 } as never)
    expect(merged.theme).toBe('light')
    expect(merged.fontSize).toBe(24)
    expect(merged.chord).toBe(DEFAULT_SETTINGS.chord)
    expect(merged.autoScrollEnabled).toBe(DEFAULT_SETTINGS.autoScrollEnabled)
  })

  test('descarta valores de tipo inválido', () => {
    const merged = mergeSettings({ fontSize: 'grande', autoScrollEnabled: 'sim' } as never)
    expect(merged.fontSize).toBe(DEFAULT_SETTINGS.fontSize)
    expect(merged.autoScrollEnabled).toBe(DEFAULT_SETTINGS.autoScrollEnabled)
  })
})

describe('persistência de configurações', () => {
  test('salva e carrega na chave usada pelos recursos existentes', () => {
    const store = memory()
    saveSettings({ ...DEFAULT_SETTINGS, theme: 'light' }, store)
    expect(store.getItem('mrqCifrasSettings')).toContain('"theme":"light"')
    expect(loadSettings(store).theme).toBe('light')
  })

  test('carrega padrões quando não há nada salvo ou JSON está corrompido', () => {
    expect(loadSettings(memory())).toEqual(DEFAULT_SETTINGS)
    const broken = memory()
    broken.setItem('mrqCifrasSettings', '{')
    expect(loadSettings(broken)).toEqual(DEFAULT_SETTINGS)
  })

  test('atualiza só o trecho informado e notifica os componentes', () => {
    const events: string[] = []
    window.addEventListener('mrq-settings', () => events.push('mrq-settings'))
    const stored = updateSettings({ scrollSpeed: 7 })
    expect(stored.scrollSpeed).toBe(7)
    expect(stored.theme).toBe(DEFAULT_SETTINGS.theme)
    expect(events).toEqual(['mrq-settings'])
    expect(loadSettings().scrollSpeed).toBe(7)
  })

  test('restaurar volta aos padrões', () => {
    updateSettings({ theme: 'light' })
    expect(resetSettings()).toEqual(DEFAULT_SETTINGS)
    expect(loadSettings().theme).toBe(DEFAULT_SETTINGS.theme)
  })
})

describe('paleta base44', () => {
  test('usa as cores da cifra do Base44 quando não há configuração salva', () => {
    const loaded = loadSettings(memory())
    expect(loaded.chord).toBe('#fb923c')
    expect(loaded.chorus).toBe('#4ade80')
    expect(loaded.tab).toBe('#38bdf8')
    expect(loaded.secondVoice).toBe('#d8b4fe')
  })

  test('migra uma vez as cores antigas salvas mantendo as outras preferências', () => {
    const store = memory()
    store.setItem('mrqCifrasSettings', JSON.stringify({
      chord: '#00FF7F', chorus: '#FFFFFF', tab: '#3B82F6', secondVoice: '#EC4899', fontSize: 18,
    }))
    const loaded = loadSettings(store)
    expect(loaded.chord).toBe('#fb923c')
    expect(loaded.chorus).toBe('#4ade80')
    expect(loaded.tab).toBe('#38bdf8')
    expect(loaded.secondVoice).toBe('#d8b4fe')
    expect(loaded.fontSize).toBe(18)
    const saved = JSON.parse(store.getItem('mrqCifrasSettings') ?? '{}') as Record<string, unknown>
    expect(saved.chord).toBe('#fb923c')
  })

  test('preserva cores personalizadas diferentes da paleta antiga', () => {
    const store = memory()
    store.setItem('mrqCifrasSettings', JSON.stringify({ chord: '#112233', tab: '#445566' }))
    const loaded = loadSettings(store)
    expect(loaded.chord).toBe('#112233')
    expect(loaded.tab).toBe('#445566')
  })
})

describe('exportar e importar', () => {
  test('faz round-trip das configurações', () => {
    const custom = mergeSettings({ theme: 'light', fontSize: 22 } as never)
    const parsed = parseSettings(JSON.stringify(custom))
    expect(parsed.theme).toBe('light')
    expect(parsed.fontSize).toBe(22)
    expect(parsed.chord).toBe(DEFAULT_SETTINGS.chord)
  })

  test('rejeita texto que não seja um objeto', () => {
    expect(() => parseSettings('null')).toThrow()
    expect(() => parseSettings('[]')).toThrow()
  })
})
