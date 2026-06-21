import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getUsers, createUser, deactivateUser, updateUser } from '../api/users'
import { DataTable, type Column } from '../components/ui/DataTable'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { Input } from '../components/ui/Input'
import { Select } from '../components/ui/Select'
import { formatDate } from '../lib/formatters'
import { toast } from '../store/toastStore'
import { extractErrorMessage } from '../api/client'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { userInviteSchema, type UserInviteFormData } from '../lib/schemas/invoices'
import type { User } from '../types'

export function UsersPage() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [deactivateTarget, setDeactivateTarget] = useState<User | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['users', page],
    queryFn: () => getUsers({ page, limit: 20 }),
  })

  const { register, handleSubmit, reset, formState: { errors } } = useForm<UserInviteFormData>({
    resolver: zodResolver(userInviteSchema),
  })

  const inviteMutation = useMutation({
    mutationFn: (data: UserInviteFormData) => createUser(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] })
      toast.success('User created')
      setInviteOpen(false)
      reset()
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  })

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => deactivateUser(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] })
      toast.success('User deactivated')
      setDeactivateTarget(null)
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  })

  const columns: Column<User>[] = [
    {
      key: 'name',
      header: 'Name',
      render: (u) => <span className="font-medium text-gray-900">{u.name}</span>,
    },
    { key: 'email', header: 'Email', render: (u) => u.email },
    {
      key: 'role',
      header: 'Role',
      render: (u) => <Badge variant={u.role}>{u.role}</Badge>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (u) => <Badge variant={u.is_active ? 'active' : 'inactive'}>{u.is_active ? 'Active' : 'Inactive'}</Badge>,
    },
    { key: 'joined', header: 'Joined', render: (u) => formatDate(u.created_at) },
    {
      key: 'actions',
      header: '',
      render: (u) =>
        u.is_active ? (
          <button onClick={() => setDeactivateTarget(u)} className="text-xs text-red-500 hover:underline">
            Deactivate
          </button>
        ) : (
          <button
            onClick={() => updateUser(u.id, { is_active: true }).then(() => {
              qc.invalidateQueries({ queryKey: ['users'] })
              toast.success('User reactivated')
            })}
            className="text-xs text-green-600 hover:underline"
          >
            Reactivate
          </button>
        ),
    },
  ]

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
        <Button onClick={() => setInviteOpen(true)}>+ Add User</Button>
      </div>

      <DataTable
        columns={columns}
        data={data?.data ?? []}
        keyExtractor={(u) => u.id}
        isLoading={isLoading}
        total={data?.meta.total}
        page={page}
        limit={20}
        onPageChange={setPage}
        emptyMessage="No users found."
      />

      <Modal
        open={inviteOpen}
        onClose={() => { setInviteOpen(false); reset() }}
        title="Add New User"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setInviteOpen(false)}>Cancel</Button>
            <Button type="submit" form="invite-form" loading={inviteMutation.isPending}>Add User</Button>
          </>
        }
      >
        <form id="invite-form" onSubmit={handleSubmit((d) => inviteMutation.mutate(d))} className="space-y-3">
          <Input label="Name" error={errors.name?.message} {...register('name')} />
          <Input label="Email" type="email" error={errors.email?.message} {...register('email')} />
          <Select
            label="Role"
            options={[
              { value: 'manager', label: 'Manager' },
              { value: 'cashier', label: 'Cashier' },
            ]}
            error={errors.role?.message}
            {...register('role')}
          />
          <Input label="Password" type="password" error={errors.password?.message} {...register('password')} />
        </form>
      </Modal>

      <Modal
        open={!!deactivateTarget}
        onClose={() => setDeactivateTarget(null)}
        title="Deactivate User?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeactivateTarget(null)}>Cancel</Button>
            <Button variant="danger" onClick={() => deactivateTarget && deactivateMutation.mutate(deactivateTarget.id)} loading={deactivateMutation.isPending}>
              Deactivate
            </Button>
          </>
        }
      >
        <p className="text-sm text-gray-600">
          <strong>{deactivateTarget?.name}</strong> will no longer be able to log in.
        </p>
      </Modal>
    </div>
  )
}
