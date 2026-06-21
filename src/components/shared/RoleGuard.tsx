import type { ReactNode } from 'react'
import { useRoleCheck } from '../../hooks/useRoleCheck'
import type { Role } from '../../types'

interface RoleGuardProps {
  roles: Role[]
  children: ReactNode
  fallback?: ReactNode
}

export function RoleGuard({ roles, children, fallback = null }: RoleGuardProps) {
  const allowed = useRoleCheck(roles)
  return allowed ? <>{children}</> : <>{fallback}</>
}
