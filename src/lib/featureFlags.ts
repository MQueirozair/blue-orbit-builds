export function isFeatureEnabled(key: string, fallback = true): boolean {
  try {
    if (typeof localStorage === 'undefined') return fallback
    const raw = localStorage.getItem('mrqCifrasSettings')
    if (!raw) return fallback
    const settings = JSON.parse(raw) as Record<string, unknown>
    const value = settings?.[key]
    return typeof value === 'boolean' ? value : fallback
  } catch {
    return fallback
  }
}
