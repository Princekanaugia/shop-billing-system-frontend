import { cn } from '../../lib/cn'

type BadgeVariant =
  | 'paid'
  | 'unpaid'
  | 'partial'
  | 'low-stock'
  | 'void'
  | 'draft'
  | 'finalized'
  | 'pending'
  | 'received'
  | 'cancelled'
  | 'owner'
  | 'manager'
  | 'cashier'
  | 'active'
  | 'inactive'
  | 'default'

const variantClasses: Record<BadgeVariant, string> = {
  paid: 'bg-green-100 text-green-700',
  unpaid: 'bg-red-100 text-red-700',
  partial: 'bg-amber-100 text-amber-700',
  'low-stock': 'bg-amber-100 text-amber-700',
  void: 'bg-red-100 text-red-700',
  draft: 'bg-gray-100 text-gray-700',
  finalized: 'bg-green-100 text-green-700',
  pending: 'bg-amber-100 text-amber-700',
  received: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700',
  owner: 'bg-primary-100 text-primary-700',
  manager: 'bg-blue-100 text-blue-700',
  cashier: 'bg-gray-100 text-gray-700',
  active: 'bg-green-100 text-green-700',
  inactive: 'bg-gray-100 text-gray-500',
  default: 'bg-gray-100 text-gray-700',
}

interface BadgeProps {
  variant?: BadgeVariant
  children: React.ReactNode
  className?: string
}

export function Badge({ variant = 'default', children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize',
        variantClasses[variant],
        className
      )}
    >
      {children}
    </span>
  )
}
