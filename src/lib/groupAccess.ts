import { OWNER } from './auth'
import type { DB, Group, GroupEvent, Repertoire } from './types'

export const norm = (value?: string) => String(value || '').trim().toLowerCase()

/** Dono do grupo e Admin Plus sempre entram; demais apenas se estiverem na lista. */
export function isGroupMember(group: Group, email?: string): boolean {
  const who = norm(email)
  if (!who) return false
  if (norm(group.ownerEmail) === who || norm(OWNER.email) === who) return true
  return (group.memberEmails || []).some((item) => norm(item) === who)
}

export function isGroupOwner(group: Group, email?: string): boolean {
  const who = norm(email)
  return !!who && (norm(group.ownerEmail) === who || norm(OWNER.email) === who)
}

export function groupRoster(group: Group): string[] {
  return [...new Set([group.ownerEmail, ...(group.memberEmails || [])].map(norm).filter(Boolean))]
}

export function pendingInvite(group: Group, email?: string) {
  const who = norm(email)
  return (group.invites || []).find((invite) => norm(invite.email) === who) || null
}

export function pendingRequest(group: Group, email?: string) {
  const who = norm(email)
  return (group.requests || []).find((request) => norm(request.email) === who) || null
}

/** Ensaios cancelados que o usuário tem direito de ver. */
export function canceledGroupEvents(db: DB, email?: string): Array<GroupEvent & { groupName: string }> {
  return db.groups.flatMap((group) => {
    if (!isGroupMember(group, email)) return []
    return (group.events || [])
      .filter((event) => event.canceled)
      .map((event) => ({ ...event, groupName: group.name }))
  }).sort((a, b) => String(b.canceledAt || '').localeCompare(String(a.canceledAt || '')))
}

/** Repertórios de grupo só são visíveis para quem pertence ao grupo. */
export function visibleRepertoires(db: DB, email?: string): Repertoire[] {
  return db.repertoires.filter((list) => {
    if (!list.groupId) return true
    const group = db.groups.find((g) => g.id === list.groupId)
    return !!group && isGroupMember(group, email)
  })
}

export type PlannedEvent = GroupEvent & { groupId: string; groupName: string; repertoireName?: string }

/** Próximos ensaios em que o membro confirmou presença, com o repertório do dia. */
export function eventPlan(db: DB, email?: string): PlannedEvent[] {
  const who = norm(email)
  const today = new Date().toISOString().slice(0, 10)
  return db.groups.flatMap((group) => {
    if (!isGroupMember(group, email)) return []
    return (group.events || [])
      .filter((event) => !event.canceled && !event.completed && event.date >= today
        && (event.confirmedEmails || []).some((item) => norm(item) === who))
      .map((event) => ({
        ...event, groupId: group.id, groupName: group.name,
        repertoireName: db.repertoires.find((list) => list.id === event.repertoireId)?.name,
      }))
  }).sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
}

/** Atalho usado pelo cartão da home: só as confirmações que interessam ao membro. */
export function confirmedGroupEvents(db: DB, email?: string): PlannedEvent[] {
  return eventPlan(db, email)
}

/** Resumo simples de presença e meta do grupo, exibido na área de ferramentas. */
export function attendanceStats(group: Group) {
  const events = (group.events || []).filter((event) => !event.canceled)
  const confirmed = new Set(events.flatMap((event) => (event.confirmedEmails || []).map(norm))).size
  const checkedIn = new Set(events.flatMap((event) => (event.checkedInEmails || []).map(norm))).size
  const goal = group.goals?.[0]
  return {
    confirmed,
    checkedIn,
    goal: goal?.label || '',
    goalProgress: goal?.progress || 0,
  }
}
