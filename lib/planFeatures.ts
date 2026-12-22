export const FREE_PRESET_LIMIT = 2

export const PREMIUM_STATUSES: readonly string[] = ['active', 'trialing', 'past_due']

interface SubscriptionLike {
  plan: string
  status: string
  stripeCurrentPeriodEnd: Date | string | null
}

export function isPremium(subscription: SubscriptionLike | null | undefined): boolean {
  if (!subscription) return false
  if (subscription.plan !== 'premium') return false
  if (!PREMIUM_STATUSES.includes(subscription.status)) return false
  if (subscription.status === 'past_due') return true
  if (!subscription.stripeCurrentPeriodEnd) return false
  return new Date(subscription.stripeCurrentPeriodEnd) > new Date()
}

export function canSaveMorePresets(
  subscription: SubscriptionLike | null | undefined,
  currentCount: number,
): boolean {
  if (isPremium(subscription)) return true
  return currentCount < FREE_PRESET_LIMIT
}
