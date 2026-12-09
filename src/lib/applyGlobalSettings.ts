import type { AppSettings } from './settings'

const ACCENTS: Record<string, string> = {
  purple: '#a855f7',
  blue: '#3b82f6',
  green: '#00ff7f',
  orange: '#fb923c',
  red: '#ef4444',
  pink: '#ec4899',
}

const FONTS: Record<string, string> = {
  system: 'Inter, ui-sans-serif, system-ui, sans-serif',
  serif: 'Georgia, serif',
  mono: 'ui-monospace, SFMono-Regular, monospace',
}

/** Aplica as preferências globais no documento, para themes e acessibilidade valerem em qualquer rota. */
export function applyGlobalSettings(settings: AppSettings): void {
  const root = document.documentElement
  root.dataset.theme = settings.theme
  const accent = ACCENTS[settings.accentColor] ?? settings.accentColor
  root.style.setProperty('--color-accent', accent)
  root.style.setProperty('--accent-color', accent)
  root.style.setProperty('--color-bg', settings.background)
  root.style.setProperty('--color-text', settings.text)
  root.style.setProperty('--font-sans', FONTS[settings.fontFamily] ?? FONTS.system)
  root.style.setProperty('--control-scale', settings.largeButtons ? '1.15' : '1')
  root.style.setProperty('--motion-scale', settings.reducedMotion ? '0' : '1')
  root.classList.toggle('high-contrast', settings.highContrast)
  root.classList.toggle('large-buttons', settings.largeButtons)
  root.classList.toggle('reduced-motion', settings.reducedMotion)
}
