import { useAuth } from './useAuth'
import type { Role } from '../types'

export function useRoleCheck(allowedRoles: Role[]): boolean {
  const { role } = useAuth()
  if (!role) return false
  return allowedRoles.includes(role)
}
