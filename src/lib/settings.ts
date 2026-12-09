// Preferências locais do app. A chave é a mesma lida pelos recursos de seção e flags.
import { useEffect, useState } from 'react'

export type AppSettings = {
  theme: 'dark' | 'light' | 'auto'
  accentColor: string
  background: string
  text: string
  chord: string
  chorus: string
  tab: string
  secondVoice: string
  fontSize: number
  fontFamily: string
  lineSpacing: 'compact' | 'normal' | 'relaxed'
  showLyricsAndChords: boolean
  showUppercase: boolean
  showInvertedChords: boolean
  showPreviewOnHover: boolean
  compactMode: boolean
  highlightCurrentSection: boolean
  sectionNavOpacity: number
  instrument: string
  defaultTuning: string
  showDiagrams: boolean
  diagramStyle: string
  autoScrollEnabled: boolean
  scrollSpeed: number
  scrollSmooth: boolean
  pauseOnManualScroll: boolean
  preferSharps: boolean
  showOriginalKey: boolean
  quickTranspose: boolean
  printChords: boolean
  printSections: boolean
  printPageNumbers: boolean
  paperSize: string
  printOrientation: string
  offline: boolean
  autoSync: boolean
  syncInterval: number
  browserNotifications: boolean
  emailNotifications: boolean
  notifyNewSongs: boolean
  notifyRepertoireChanges: boolean
  profilePublic: boolean
  showActivity: boolean
  allowInvites: boolean
  showRecentlyViewed: boolean
  recentlyViewedCount: number
  pdfDefaultIncludeNotes: boolean
  pdfDefaultIncludeLyrics: boolean
  autoBackup: boolean
  backupFrequency: string
  cloudBackup: boolean
  lazyLoadImages: boolean
  reducedMotion: boolean
  hardwareAcceleration: boolean
  cacheSize: number
  highContrast: boolean
  largeButtons: boolean
  screenReader: boolean
  keyboardShortcuts: boolean
  voiceSearch: boolean
  soundRecognition: boolean
  repertoireGallery: boolean
  voiceSongSelection: boolean
  globalMetronome: boolean
  videoLoop: boolean
  autoBpmDetection: boolean
  developerMode: boolean
  betaFeatures: boolean
  analytics: boolean
  crashReports: boolean
}

export const SETTINGS_KEY = 'mrqCifrasSettings'

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark', accentColor: 'purple', background: '#0B0E14', text: '#FFFFFF',
  chord: '#fb923c', chorus: '#4ade80', tab: '#38bdf8', secondVoice: '#d8b4fe',
  fontSize: 16, fontFamily: 'system', lineSpacing: 'normal',
  showLyricsAndChords: true, showUppercase: false, showInvertedChords: false,
  showPreviewOnHover: true, compactMode: false, highlightCurrentSection: true, sectionNavOpacity: 85,
  instrument: 'guitar', defaultTuning: 'standard', showDiagrams: true, diagramStyle: 'modern',
  autoScrollEnabled: true, scrollSpeed: 3, scrollSmooth: true, pauseOnManualScroll: true,
  preferSharps: true, showOriginalKey: true, quickTranspose: true,
  printChords: true, printSections: true, printPageNumbers: true, paperSize: 'A4', printOrientation: 'portrait',
  offline: true, autoSync: true, syncInterval: 5,
  browserNotifications: true, emailNotifications: true, notifyNewSongs: true, notifyRepertoireChanges: true,
  profilePublic: false, showActivity: true, allowInvites: true, showRecentlyViewed: true, recentlyViewedCount: 5,
  pdfDefaultIncludeNotes: true, pdfDefaultIncludeLyrics: true, autoBackup: true, backupFrequency: 'weekly', cloudBackup: false,
  lazyLoadImages: true, reducedMotion: false, hardwareAcceleration: true, cacheSize: 100,
  highContrast: false, largeButtons: false, screenReader: false, keyboardShortcuts: true,
  voiceSearch: true, soundRecognition: true, repertoireGallery: true, voiceSongSelection: true,
  globalMetronome: true, videoLoop: true, autoBpmDetection: true,
  developerMode: false, betaFeatures: false, analytics: true, crashReports: true,
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function browserStorage(): StorageLike | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}

export function mergeSettings(input: Partial<AppSettings> | Record<string, unknown> | null | undefined): AppSettings {
  const source = input && typeof input === 'object' && !Array.isArray(input) ? input as Record<string, unknown> : {}
  const out = { ...DEFAULT_SETTINGS }
  for (const [key, fallback] of Object.entries(DEFAULT_SETTINGS)) {
    const value = source[key]
    if (typeof fallback === 'boolean' && typeof value === 'boolean') (out as unknown as Record<string, unknown>)[key] = value
    else if (typeof fallback === 'number' && typeof value === 'number' && Number.isFinite(value)) (out as unknown as Record<string, unknown>)[key] = value
    else if (typeof fallback === 'string' && typeof value === 'string' && value.length > 0) (out as unknown as Record<string, unknown>)[key] = value
  }
  return out
}

const LEGACY_PALETTE: Record<string, string> = {
  chord: '#00FF7F', chorus: '#FFFFFF', tab: '#3B82F6', secondVoice: '#EC4899',
}

function migratePalette(storage: StorageLike, parsed: unknown): Record<string, unknown> {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
  const source = parsed as Record<string, unknown>
  const legacy = Object.entries(LEGACY_PALETTE).every(([key, value]) => source[key] === value)
  if (!legacy) return source
  const migrated = {
    ...source,
    chord: DEFAULT_SETTINGS.chord,
    chorus: DEFAULT_SETTINGS.chorus,
    tab: DEFAULT_SETTINGS.tab,
    secondVoice: DEFAULT_SETTINGS.secondVoice,
  }
  storage.setItem(SETTINGS_KEY, JSON.stringify(migrated))
  return migrated
}

export function loadSettings(storage: StorageLike | null = browserStorage()): AppSettings {
  if (!storage) return { ...DEFAULT_SETTINGS }
  try {
    const raw = storage.getItem(SETTINGS_KEY)
    return raw ? mergeSettings(migratePalette(storage, JSON.parse(raw))) : { ...DEFAULT_SETTINGS }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

function notify() {
  try { window.dispatchEvent(new Event('mrq-settings')) } catch { /* sem janela */ }
}

export function saveSettings(settings: AppSettings, storage: StorageLike | null = browserStorage()): AppSettings {
  const clean = mergeSettings(settings)
  if (storage) {
    const payload = { ...clean, opacity: clean.sectionNavOpacity }
    storage.setItem(SETTINGS_KEY, JSON.stringify(payload))
  }
  notify()
  return clean
}

export function updateSettings(patch: Partial<AppSettings>): AppSettings {
  return saveSettings(mergeSettings({ ...loadSettings(), ...patch }))
}

export function resetSettings(): AppSettings {
  const storage = browserStorage()
  storage?.removeItem(SETTINGS_KEY)
  return saveSettings({ ...DEFAULT_SETTINGS })
}

export function parseSettings(text: string): AppSettings {
  const parsed = JSON.parse(text) as unknown
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Arquivo de configuração inválido.')
  const settings = (parsed as { settings?: unknown }).settings ?? parsed
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) throw new Error('Arquivo de configuração inválido.')
  return mergeSettings(settings as Record<string, unknown>)
}

export function serializeSettings(settings: AppSettings): string {
  return JSON.stringify({ settings: mergeSettings(settings) }, null, 2)
}

export function useSettings(): AppSettings {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings())
  useEffect(() => {
    const reload = () => setSettings(loadSettings())
    window.addEventListener('mrq-settings', reload)
    window.addEventListener('storage', reload)
    return () => { window.removeEventListener('mrq-settings', reload); window.removeEventListener('storage', reload) }
  }, [])
  return settings
}
