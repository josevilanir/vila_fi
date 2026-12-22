import { NextRequest } from 'next/server'
import { withAuth } from '@/lib/route-handler'
import { ok, err } from '@/lib/api-response'
import { getStripe } from '@/lib/stripe'
import { CheckoutSchema } from '@/lib/schemas/checkout'
import { getUserById } from '@/services/auth.service'
import { getOrCreateStripeCustomer, hasOpenSubscription } from '@/services/subscription.service'
import { env } from '@/lib/env'

export const POST = withAuth(async (req: NextRequest, user) => {
  const body = await req.json().catch(() => null)
  const parsed = CheckoutSchema.safeParse(body)
  if (!parsed.success) {
    return err('VALIDATION_ERROR', 'Plano inválido', 400)
  }

  const priceId = env.STRIPE_PRICE_ID_MONTHLY
  if (!priceId) {
    console.error('[create-checkout] STRIPE_PRICE_ID_MONTHLY is not configured')
    return err('INTERNAL_ERROR', 'Erro interno', 500)
  }

  const dbUser = await getUserById(user.userId)
  if (!dbUser) return err('NOT_FOUND', 'Usuário não encontrado', 404)

  const stripeCustomerId = await getOrCreateStripeCustomer(user.userId, dbUser.email)

  if (await hasOpenSubscription(stripeCustomerId)) {
    return err(
      'SUBSCRIPTION_EXISTS',
      'Você já tem uma assinatura. Gerencie o pagamento no portal do cliente.',
      409,
    )
  }

  const session = await getStripe().checkout.sessions.create({
    customer: stripeCustomerId,
    mode: 'subscription',
    payment_method_types: ['card'],
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${env.NEXT_PUBLIC_APP_URL}/app?checkout=success`,
    cancel_url: `${env.NEXT_PUBLIC_APP_URL}/app?checkout=canceled`,
    metadata: { userId: user.userId },
  })

  return ok({ checkoutUrl: session.url })
})
