import { useState } from 'react'
import { Input } from '../components/ui/Input'
import { Button } from '../components/ui/Button'
import { Select } from '../components/ui/Select'
import { toast } from '../store/toastStore'

export function SettingsPage() {
  const [shopName, setShopName] = useState('')
  const [address, setAddress] = useState('')
  const [gstNumber, setGstNumber] = useState('')
  const [taxRate, setTaxRate] = useState('18')
  const [invoicePrefix, setInvoicePrefix] = useState('INV')

  function handleSave(e: React.FormEvent) {
    e.preventDefault()
    toast.success('Settings saved')
  }

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-900">Settings</h1>

      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-gray-900">Shop Information</h2>
        <form onSubmit={handleSave} className="space-y-4">
          <Input
            label="Shop Name"
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            placeholder="Your shop name"
          />
          <Input
            label="Address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Shop address"
          />
          <Input
            label="GST Number"
            value={gstNumber}
            onChange={(e) => setGstNumber(e.target.value)}
            placeholder="22AAAAA0000A1Z5"
          />
          <Button type="submit">Save Shop Info</Button>
        </form>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-gray-900">Invoice Settings</h2>
        <div className="space-y-4">
          <Input
            label="Invoice Number Prefix"
            value={invoicePrefix}
            onChange={(e) => setInvoicePrefix(e.target.value)}
            hint={`Preview: ${invoicePrefix}-2026-00001`}
          />
          <Select
            label="Default GST Rate (%)"
            value={taxRate}
            onChange={(e) => setTaxRate(e.target.value)}
            options={[
              { value: '0', label: '0% (Exempt)' },
              { value: '5', label: '5%' },
              { value: '12', label: '12%' },
              { value: '18', label: '18% (Standard)' },
              { value: '28', label: '28%' },
            ]}
          />
          <Button onClick={() => toast.success('Invoice settings saved')}>Save Invoice Settings</Button>
        </div>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6">
        <h2 className="mb-2 text-base font-semibold text-amber-800">Danger Zone</h2>
        <p className="mb-4 text-sm text-amber-700">
          These actions affect your entire account. Proceed with caution.
        </p>
        <Button variant="danger" onClick={() => toast.warning('Contact support to deactivate your account')}>
          Deactivate Account
        </Button>
      </div>
    </div>
  )
}
