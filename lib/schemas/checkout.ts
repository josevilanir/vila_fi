import { z } from 'zod'

export const CheckoutSchema = z.strictObject({
  plan: z.literal('monthly'),
})
