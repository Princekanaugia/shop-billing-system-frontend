import { useAuthStore } from '../store/authStore'
import type { Role } from '../types'

export function useAuth() {
  const { accessToken, user, setAuth, clearAuth } = useAuthStore()

  const isAuthenticated = !!accessToken && !!user
  const role = user?.role ?? null

  function hasRole(...roles: Role[]): boolean {
    if (!role) return false
    return roles.includes(role)
  }

  return { isAuthenticated, user, role, hasRole, setAuth, clearAuth }
}
