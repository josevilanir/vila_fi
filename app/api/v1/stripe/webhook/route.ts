import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { getStripe } from '@/lib/stripe'
import { env } from '@/lib/env'
import { syncSubscription } from '@/services/subscription.service'
import { isEventProcessed, recordProcessedEvent } from '@/services/stripe-event.service'

type CustomerReference = string | { id: string } | null

function getCustomerIdToSync(event: Stripe.Event): string | null {
  switch (event.type) {
    case 'checkout.session.completed':
      return event.data.object.mode === 'subscription' ? toCustomerId(event.data.object.customer) : null
    case 'invoice.payment_succeeded':
    case 'invoice.payment_failed':
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
      return toCustomerId(event.data.object.customer)
    default:
      return null
  }
}

function toCustomerId(customer: CustomerReference): string | null {
  return typeof customer === 'string' ? customer : (customer?.id ?? null)
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text()
  const sig = req.headers.get('stripe-signature')

  if (!sig) {
    return NextResponse.json({ error: 'Missing stripe-signature' }, { status: 400 })
  }

  let event: Stripe.Event
  try {
    event = getStripe().webhooks.constructEvent(rawBody, sig, env.STRIPE_WEBHOOK_SECRET)
  } catch (e) {
    console.error('[webhook] signature verification failed', e)
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  try {
    if (await isEventProcessed(event.id)) {
      return NextResponse.json({ received: true })
    }

    const customerId = getCustomerIdToSync(event)
    if (customerId) await syncSubscription(customerId)

    await recordProcessedEvent(event.id, event.type)
  } catch (e) {
    console.error(`[webhook] error processing ${event.type}`, e)
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 })
  }

  return NextResponse.json({ received: true })
}
