import type { DB } from './types'

export type ChurchEventItem = {
  id: string
  title: string
  date: string
  time: string
  location: string
  category: string
  source: 'church' | 'group'
  groupName?: string
  confirmedCount: number
  canceled: boolean
  cancellationReason?: string
}

/** Eventos da igreja + ensaios dos grupos, num único calendário local. */
export function churchEventItems(db: DB): ChurchEventItem[] {
  const church = (db.churchEvents ?? []).map((e) => ({
    id: e.id,
    title: e.title,
    date: e.date,
    time: e.startTime,
    location: e.location,
    category: e.category,
    source: 'church' as const,
    confirmedCount: (e.confirmedEmails ?? []).length,
    canceled: Boolean(e.canceled),
    cancellationReason: e.cancellationReason,
  }))
  const groups = (db.groups ?? []).flatMap((g) => (g.events ?? []).map((e) => ({
    id: e.id,
    title: e.title,
    date: e.date,
    time: e.time,
    location: e.location || 'Local a definir',
    category: 'ensaio',
    source: 'group' as const,
    groupName: g.name,
    confirmedCount: (e.confirmedEmails ?? []).length,
    canceled: Boolean(e.canceled),
    cancellationReason: e.cancellationReason,
  })))
  return [...church, ...groups].sort((a, b) =>
    `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
}

export function eventsOnDate(items: ChurchEventItem[], date: string) {
  return items.filter((item) => item.date === date)
}

export function monthLabel(year: number, month: number) {
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })
    .format(new Date(year, month, 1))
}

export function monthKey(year: number, month: number) {
  return `${year}-${String(month + 1).padStart(2, '0')}`
}

export function shiftMonth(key: string, delta: number) {
  const [year, month] = key.split('-').map(Number)
  const date = new Date(year, month - 1 + delta, 1)
  return monthKey(date.getFullYear(), date.getMonth())
}
