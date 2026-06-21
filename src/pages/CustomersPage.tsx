import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getCustomers, createCustomer, updateCustomer } from '../api/customers'
import { DataTable, type Column } from '../components/ui/DataTable'
import { Button } from '../components/ui/Button'
import { SearchInput } from '../components/ui/SearchInput'
import { SidePanel } from '../components/ui/SidePanel'
import { Input } from '../components/ui/Input'
import { formatDate } from '../lib/formatters'
import { toast } from '../store/toastStore'
import { extractErrorMessage } from '../api/client'
import { useDebounce } from '../hooks/useDebounce'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { customerSchema, type CustomerFormData } from '../lib/schemas/customers'
import type { Customer } from '../types'

export function CustomersPage() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [panelOpen, setPanelOpen] = useState(false)
  const [editCustomer, setEditCustomer] = useState<Customer | null>(null)
  const debouncedSearch = useDebounce(search, 300)

  const { data, isLoading } = useQuery({
    queryKey: ['customers', debouncedSearch, page],
    queryFn: () => getCustomers({ page, limit: 20, search: debouncedSearch || undefined }),
  })

  const { register, handleSubmit, reset, formState: { errors } } = useForm<CustomerFormData>({
    resolver: zodResolver(customerSchema),
  })

  const saveMutation = useMutation({
    mutationFn: (formData: CustomerFormData) =>
      editCustomer ? updateCustomer(editCustomer.id, formData) : createCustomer(formData),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['customers'] })
      toast.success(editCustomer ? 'Customer updated' : 'Customer added')
      setPanelOpen(false)
      reset()
      setEditCustomer(null)
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  })

  function openCreate() {
    setEditCustomer(null)
    reset({ name: '', phone: '', email: null, address: null })
    setPanelOpen(true)
  }

  function openEdit(c: Customer) {
    setEditCustomer(c)
    reset({ name: c.name, phone: c.phone, email: c.email, address: c.address })
    setPanelOpen(true)
  }

  const columns: Column<Customer>[] = [
    {
      key: 'name',
      header: 'Name',
      render: (c) => <span className="font-medium text-gray-900">{c.name}</span>,
    },
    { key: 'phone', header: 'Phone', render: (c) => c.phone },
    { key: 'email', header: 'Email', render: (c) => c.email ?? <span className="text-gray-400">—</span> },
    { key: 'address', header: 'Address', render: (c) => c.address ?? <span className="text-gray-400">—</span> },
    { key: 'joined', header: 'Joined', render: (c) => formatDate(c.created_at) },
    {
      key: 'actions',
      header: '',
      render: (c) => (
        <button onClick={() => openEdit(c)} className="text-xs text-primary-600 hover:underline">
          Edit
        </button>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Customers</h1>
        <Button onClick={openCreate}>+ Add Customer</Button>
      </div>

      <SearchInput
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        onClear={() => setSearch('')}
        placeholder="Search by name or phone..."
        className="w-72"
      />

      <DataTable
        columns={columns}
        data={data?.data ?? []}
        keyExtractor={(c) => c.id}
        isLoading={isLoading}
        total={data?.meta.total}
        page={page}
        limit={20}
        onPageChange={setPage}
        emptyMessage="No customers yet."
      />

      <SidePanel
        open={panelOpen}
        onClose={() => { setPanelOpen(false); setEditCustomer(null) }}
        title={editCustomer ? 'Edit Customer' : 'Add Customer'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPanelOpen(false)}>Cancel</Button>
            <Button type="submit" form="customer-form" loading={saveMutation.isPending}>
              {editCustomer ? 'Save Changes' : 'Add Customer'}
            </Button>
          </>
        }
      >
        <form id="customer-form" onSubmit={handleSubmit((d) => saveMutation.mutate(d))} className="space-y-4">
          <Input label="Name" error={errors.name?.message} {...register('name')} />
          <Input label="Phone" error={errors.phone?.message} {...register('phone')} />
          <Input label="Email (optional)" type="email" error={errors.email?.message} {...register('email')} />
          <Input label="Address (optional)" error={errors.address?.message} {...register('address')} />
        </form>
      </SidePanel>
    </div>
  )
}
