import type { UserProfile } from './types'

export type BirthdayHighlight = {
  name: string
  birthDate: string
  day: number
  month: string
  daysUntil: number
}

const MONTH = new Intl.DateTimeFormat('pt-BR', { month: 'long' })

/**
 * Aniversário nos próximos `ahead` dias (inclusive). Vira o ano naturalmente:
 * quem nasce em janeiro é destacado ainda em dezembro.
 */
export function upcomingBirthday(
  user: UserProfile,
  now = new Date(),
  ahead = 10,
): BirthdayHighlight | null {
  const birthDate = (user.birthDate ?? '').trim()
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate)
  if (!match) return null
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return null

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  let next = new Date(now.getFullYear(), month - 1, day)
  if (next < today) next = new Date(now.getFullYear() + 1, month - 1, day)

  const daysUntil = Math.round((next.getTime() - today.getTime()) / 86_400_000)
  if (daysUntil < 0 || daysUntil > ahead) return null

  const name = (user.givenName || user.name || '').trim() || 'você'
  return {
    name,
    birthDate,
    day: next.getDate(),
    month: MONTH.format(next),
    daysUntil,
  }
}
