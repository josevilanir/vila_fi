import { prisma } from '@/lib/prisma'
import { getStripe } from '@/lib/stripe'
import { isPremium, PREMIUM_STATUSES } from '@/lib/planFeatures'
import { AppError } from '@/lib/errors'
import { SafeSubscription } from '@/lib/types'
import type { Subscription } from '@prisma/client'
import type Stripe from 'stripe'

export { AppError as SubscriptionError }

const STRIPE_LIST_TIMEOUT_MS = 10_000
const STRIPE_LIST_LIMIT = 100
const OPEN_SUBSCRIPTION_STATUSES: readonly string[] = ['active', 'trialing', 'past_due', 'unpaid', 'paused']
const STRIPE_RESOURCE_MISSING = 'resource_missing'
const SYNC_TRANSACTION_TIMEOUT_MS = 20_000
const SYNC_TRANSACTION_MAX_WAIT_MS = 5_000

export function toSafeSubscription(sub: Subscription): SafeSubscription {
  return {
    id: sub.id,
    plan: sub.plan,
    status: sub.status,
    stripeCurrentPeriodEnd: sub.stripeCurrentPeriodEnd,
    createdAt: sub.createdAt,
    updatedAt: sub.updatedAt,
  }
}

export async function getOrCreateStripeCustomer(userId: string, email: string): Promise<string> {
  const sub = await prisma.subscription.findUnique({ where: { userId } })
  if (sub) return sub.stripeCustomerId

  const customer = await getStripe().customers.create({ email, metadata: { userId } })

  await prisma.subscription.create({
    data: {
      userId,
      stripeCustomerId: customer.id,
      plan: 'free',
      status: 'inactive',
    },
  })

  return customer.id
}

export async function getUserSubscription(userId: string) {
  return prisma.subscription.findUnique({ where: { userId } })
}

export async function getUserPlan(userId: string): Promise<'free' | 'premium'> {
  const sub = await prisma.subscription.findUnique({ where: { userId } })
  return isPremium(sub) ? 'premium' : 'free'
}

function pickCurrentSubscription(
  subscriptions: Stripe.Subscription[],
): Stripe.Subscription | undefined {
  const rank = ({ status }: Stripe.Subscription) => {
    const index = PREMIUM_STATUSES.indexOf(status)
    return index === -1 ? PREMIUM_STATUSES.length : index
  }
  return [...subscriptions].sort((a, b) => rank(a) - rank(b) || b.created - a.created)[0]
}

function toSubscriptionData(subscription: Stripe.Subscription | undefined) {
  if (!subscription) {
    return {
      stripeSubscriptionId: null,
      stripePriceId: null,
      stripeCurrentPeriodEnd: null,
      status: 'inactive',
      plan: 'free',
    }
  }

  const item = subscription.items.data[0]
  return {
    stripeSubscriptionId: subscription.id,
    stripePriceId: item.price.id,
    stripeCurrentPeriodEnd: new Date(item.current_period_end * 1000),
    status: subscription.status,
    plan: PREMIUM_STATUSES.includes(subscription.status) ? 'premium' : 'free',
  }
}

async function listStripeSubscriptions(stripeCustomerId: string): Promise<Stripe.Subscription[]> {
  try {
    const { data } = await getStripe().subscriptions.list(
      { customer: stripeCustomerId, status: 'all', limit: STRIPE_LIST_LIMIT },
      { timeout: STRIPE_LIST_TIMEOUT_MS, maxNetworkRetries: 0 },
    )
    return data
  } catch (e: unknown) {
    const stripeError = e as { code?: string }
    if (stripeError?.code !== STRIPE_RESOURCE_MISSING) throw e
    console.warn('[subscription] the Stripe customer no longer exists; treating as no subscription')
    return []
  }
}

export async function hasOpenSubscription(stripeCustomerId: string): Promise<boolean> {
  const subscriptions = await listStripeSubscriptions(stripeCustomerId)
  return subscriptions.some(({ status }) => OPEN_SUBSCRIPTION_STATUSES.includes(status))
}

export async function syncSubscription(stripeCustomerId: string): Promise<void> {
  await prisma.$transaction(
    async (tx) => {
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "Subscription" WHERE "stripeCustomerId" = ${stripeCustomerId} FOR UPDATE
      `
      if (rows.length === 0) {
        console.warn('[subscription] sync skipped: no local record for the Stripe customer')
        return
      }

      const subscriptions = await listStripeSubscriptions(stripeCustomerId)

      await tx.subscription.update({
        where: { stripeCustomerId },
        data: toSubscriptionData(pickCurrentSubscription(subscriptions)),
      })
    },
    { timeout: SYNC_TRANSACTION_TIMEOUT_MS, maxWait: SYNC_TRANSACTION_MAX_WAIT_MS },
  )
}
