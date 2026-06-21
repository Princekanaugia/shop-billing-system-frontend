import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { format, subDays } from 'date-fns'
import { getInvoices, voidInvoice, createCreditNote, addPayment, getInvoicePdfUrl } from '../api/invoices'
import { useAuth } from '../hooks/useAuth'
import { DataTable, type Column } from '../components/ui/DataTable'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { DateRangePicker } from '../components/ui/DateRangePicker'
import { Select } from '../components/ui/Select'
import { Input } from '../components/ui/Input'
import { formatCurrency, formatDateTime } from '../lib/formatters'
import { toast } from '../store/toastStore'
import { extractErrorMessage } from '../api/client'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { creditNoteSchema, addPaymentSchema, type CreditNoteFormData, type AddPaymentFormData } from '../lib/schemas/invoices'
import type { Invoice, PaymentMethod } from '../types'

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'upi', label: 'UPI' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
]

export function InvoicesPage() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { hasRole, user } = useAuth()
  const canManage = hasRole('owner', 'manager')

  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [paymentStatus, setPaymentStatus] = useState('')
  const [from, setFrom] = useState(format(subDays(new Date(), 29), 'yyyy-MM-dd'))
  const [to, setTo] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [voidTarget, setVoidTarget] = useState<Invoice | null>(null)
  const [creditTarget, setCreditTarget] = useState<Invoice | null>(null)
  const [paymentTarget, setPaymentTarget] = useState<Invoice | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['invoices', page, status, paymentStatus, from, to],
    queryFn: () =>
      getInvoices({
        page,
        limit: 20,
        status: status || undefined,
        payment_status: paymentStatus || undefined,
        from,
        to,
      }),
  })

  const voidMutation = useMutation({
    mutationFn: (id: string) => voidInvoice(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] })
      toast.success('Invoice voided')
      setVoidTarget(null)
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  })

  const { register: regCredit, handleSubmit: handleCredit, reset: resetCredit, formState: { errors: creditErrors } } =
    useForm<CreditNoteFormData>({ resolver: zodResolver(creditNoteSchema) })

  const creditMutation = useMutation({
    mutationFn: (data: CreditNoteFormData) => createCreditNote(creditTarget!.id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] })
      toast.success('Credit note issued')
      setCreditTarget(null)
      resetCredit()
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  })

  const { register: regPay, handleSubmit: handlePay, reset: resetPay, formState: { errors: payErrors } } =
    useForm<AddPaymentFormData>({ resolver: zodResolver(addPaymentSchema) })

  const paymentMutation = useMutation({
    mutationFn: (data: AddPaymentFormData) => addPayment(paymentTarget!.id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] })
      toast.success('Payment recorded')
      setPaymentTarget(null)
      resetPay()
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  })

  const columns: Column<Invoice>[] = [
    {
      key: 'number',
      header: 'Invoice #',
      render: (inv) => (
        <button
          onClick={() => navigate(`/invoices/${inv.id}`)}
          className="font-mono font-semibold text-primary-600 hover:underline"
        >
          {inv.invoice_number}
        </button>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      render: (inv) => <span className="text-gray-500 text-xs">{formatDateTime(inv.created_at)}</span>,
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (inv) => inv.customer?.name ?? <span className="text-gray-400">Walk-in</span>,
    },
    {
      key: 'total',
      header: 'Total',
      render: (inv) => <span className="tabular-nums font-semibold">{formatCurrency(inv.grand_total)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (inv) => <Badge variant={inv.status}>{inv.status}</Badge>,
    },
    {
      key: 'payment',
      header: 'Payment',
      render: (inv) => <Badge variant={inv.payment_status}>{inv.payment_status}</Badge>,
    },
    {
      key: 'actions',
      header: '',
      render: (inv) => (
        <div className="flex items-center gap-2 text-xs">
          <a href={getInvoicePdfUrl(inv.id)} target="_blank" rel="noreferrer" className="text-gray-500 hover:text-gray-700">
            PDF
          </a>
          {canManage && inv.status === 'finalized' && (
            <button onClick={() => setCreditTarget(inv)} className="text-blue-500 hover:underline">
              Credit Note
            </button>
          )}
          {canManage && inv.payment_status !== 'paid' && inv.status === 'finalized' && (
            <button onClick={() => setPaymentTarget(inv)} className="text-green-600 hover:underline">
              Add Payment
            </button>
          )}
          {canManage && inv.status === 'draft' && (
            <button onClick={() => setVoidTarget(inv)} className="text-red-500 hover:underline">
              Void
            </button>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Invoices</h1>
        <Button onClick={() => navigate('/billing')}>+ New Invoice</Button>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <DateRangePicker from={from} to={to} onFromChange={setFrom} onToChange={setTo} />
        <Select
          options={[
            { value: '', label: 'All statuses' },
            { value: 'draft', label: 'Draft' },
            { value: 'finalized', label: 'Finalized' },
            { value: 'void', label: 'Void' },
          ]}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="w-36"
        />
        <Select
          options={[
            { value: '', label: 'All payments' },
            { value: 'unpaid', label: 'Unpaid' },
            { value: 'partial', label: 'Partial' },
            { value: 'paid', label: 'Paid' },
          ]}
          value={paymentStatus}
          onChange={(e) => setPaymentStatus(e.target.value)}
          className="w-36"
        />
      </div>

      <DataTable
        columns={columns}
        data={data?.data ?? []}
        keyExtractor={(inv) => inv.id}
        isLoading={isLoading}
        total={data?.meta.total}
        page={page}
        limit={20}
        onPageChange={setPage}
        emptyMessage="No invoices found."
      />

      {/* Void confirm */}
      <Modal
        open={!!voidTarget}
        onClose={() => setVoidTarget(null)}
        title="Void Invoice?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setVoidTarget(null)}>Cancel</Button>
            <Button variant="danger" loading={voidMutation.isPending} onClick={() => voidTarget && voidMutation.mutate(voidTarget.id)}>
              Void Invoice
            </Button>
          </>
        }
      >
        <p className="text-sm text-gray-600">
          Invoice <strong>{voidTarget?.invoice_number}</strong> will be voided. This cannot be undone.
        </p>
      </Modal>

      {/* Credit note */}
      <Modal
        open={!!creditTarget}
        onClose={() => { setCreditTarget(null); resetCredit() }}
        title={`Issue Credit Note — ${creditTarget?.invoice_number}`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreditTarget(null)}>Cancel</Button>
            <Button type="submit" form="credit-form" loading={creditMutation.isPending}>Issue</Button>
          </>
        }
      >
        <form id="credit-form" onSubmit={handleCredit((d) => creditMutation.mutate(d))} className="space-y-3">
          <Input
            label="Amount (₹)"
            type="number"
            step="0.01"
            hint={`Max: ${formatCurrency(creditTarget?.grand_total ?? 0)}`}
            error={creditErrors.amount?.message}
            {...regCredit('amount', { valueAsNumber: true })}
          />
          <Input
            label="Reason"
            placeholder="Return, overcharge, damage..."
            error={creditErrors.reason?.message}
            {...regCredit('reason')}
          />
        </form>
      </Modal>

      {/* Add payment */}
      <Modal
        open={!!paymentTarget}
        onClose={() => { setPaymentTarget(null); resetPay() }}
        title={`Add Payment — ${paymentTarget?.invoice_number}`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPaymentTarget(null)}>Cancel</Button>
            <Button type="submit" form="payment-form" loading={paymentMutation.isPending}>Record Payment</Button>
          </>
        }
      >
        <form id="payment-form" onSubmit={handlePay((d) => paymentMutation.mutate(d))} className="space-y-3">
          <p className="text-sm text-gray-500">
            Remaining: <strong>{formatCurrency((paymentTarget?.grand_total ?? 0) - (paymentTarget?.amount_paid ?? 0))}</strong>
          </p>
          <Input
            label="Amount (₹)"
            type="number"
            step="0.01"
            error={payErrors.amount?.message}
            {...regPay('amount', { valueAsNumber: true })}
          />
          <Select
            label="Method"
            options={PAYMENT_METHODS}
            error={payErrors.method?.message}
            {...regPay('method')}
          />
        </form>
      </Modal>
    </div>
  )
}
