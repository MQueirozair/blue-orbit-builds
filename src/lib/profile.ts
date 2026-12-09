import type { UserProfile } from './types'

export type RequiredProfileField = 'name' | 'birthDate' | 'phone'

/** Regra da home: o aviso só some quando os três campos foram preenchidos e salvos. */
export function missingProfileFields(user: UserProfile): RequiredProfileField[] {
  const missing: RequiredProfileField[] = []
  if (!user.name?.trim()) missing.push('name')
  if (!user.birthDate) missing.push('birthDate')
  if (!user.phone?.trim()) missing.push('phone')
  return missing
}

export function isProfileComplete(user: UserProfile): boolean {
  return Boolean(user.profileCompletedAt) && missingProfileFields(user).length === 0
}
