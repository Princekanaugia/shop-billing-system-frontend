import { z } from 'zod'

export const customerSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  phone: z.string().min(1, 'Phone is required'),
  email: z.string().email('Invalid email').nullable().optional(),
  address: z.string().nullable().optional(),
})

export type CustomerFormData = z.infer<typeof customerSchema>
