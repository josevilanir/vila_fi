import { describe, it, expect, beforeEach, vi } from 'vitest'
import { NextRequest } from 'next/server'

const eventStore = vi.hoisted(() => new Map<string, { id: string; type: string }>())

const txMock = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  subscription: { update: vi.fn() },
}))

const prismaMock = vi.hoisted(() => ({
  stripeEvent: {
    findUnique: vi.fn(),
    create: vi.fn(),
  },
  $transaction: vi.fn(),
}))

const stripeMock = vi.hoisted(() => ({
  webhooks: { constructEvent: vi.fn() },
  subscriptions: { list: vi.fn() },
}))

vi.mock('@/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('@/lib/stripe', () => ({ getStripe: () => stripeMock }))

import { POST } from './route'

const EVENT = {
  id: 'evt_1',
  type: 'customer.subscription.deleted',
  data: { object: { id: 'sub_1', customer: 'cus_1' } },
}

const PERIOD_END = 1_900_000_000

function stripeSubscription(id: string, status: string, created: number) {
  return {
    id,
    status,
    created,
    items: { data: [{ current_period_end: PERIOD_END, price: { id: `price_${id}` } }] },
  }
}

function receive(type: string, object: Record<string, unknown>) {
  stripeMock.webhooks.constructEvent.mockReturnValue({ id: 'evt_1', type, data: { object } })
  return deliver()
}

const DB_DETAIL = 'connection refused at db.internal:5432'

function deliver(signature: string | null = 't=1,v1=sig') {
  return POST(
    new NextRequest('http://localhost:3000/api/v1/stripe/webhook', {
      method: 'POST',
      body: JSON.stringify(EVENT),
      headers: signature ? { 'stripe-signature': signature } : {},
    }),
  )
}

async function storeEvent({ data }: { data: { id: string; type: string } }) {
  if (eventStore.has(data.id)) {
    throw Object.assign(new Error('Unique constraint failed'), { code: 'P2002' })
  }
  eventStore.set(data.id, data)
  return data
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  eventStore.clear()
  stripeMock.webhooks.constructEvent.mockReturnValue(EVENT)
  prismaMock.stripeEvent.findUnique.mockImplementation(
    async ({ where }: { where: { id: string } }) => eventStore.get(where.id) ?? null,
  )
  prismaMock.stripeEvent.create.mockImplementation(storeEvent)
  prismaMock.$transaction.mockImplementation(async (run: (tx: typeof txMock) => unknown) => run(txMock))
  txMock.$queryRaw.mockResolvedValue([{ id: 'row_1' }])
  txMock.subscription.update.mockResolvedValue({})
  stripeMock.subscriptions.list.mockResolvedValue({
    data: [stripeSubscription('sub_1', 'canceled', 1_000)],
  })
})

describe('POST /api/v1/stripe/webhook', () => {
  it('falha, depois nova entrega: processes the event on the second delivery', async () => {
    txMock.subscription.update.mockRejectedValueOnce(new Error(DB_DETAIL))

    const first = await deliver()

    expect(first.status).toBe(500)
    expect(eventStore.has(EVENT.id)).toBe(false)

    const second = await deliver()

    expect(second.status).toBe(200)
    expect(txMock.subscription.update).toHaveBeenCalledTimes(2)
    expect(eventStore.has(EVENT.id)).toBe(true)
  })

  it('returns 200 without reprocessing an event already completed', async () => {
    eventStore.set(EVENT.id, { id: EVENT.id, type: EVENT.type })

    const res = await deliver()

    expect(res.status).toBe(200)
    expect(txMock.subscription.update).not.toHaveBeenCalled()
  })

  it('returns 200 when another delivery registers the event first (P2002)', async () => {
    txMock.subscription.update.mockImplementation(async () => {
      eventStore.set(EVENT.id, { id: EVENT.id, type: EVENT.type })
      return {}
    })

    const res = await deliver()

    expect(res.status).toBe(200)
    await expect(prismaMock.stripeEvent.create.mock.results[0].value).rejects.toMatchObject({
      code: 'P2002',
    })
  })

  it('does not mistake a unique violation while processing for a completed event', async () => {
    txMock.subscription.update.mockRejectedValueOnce(
      Object.assign(new Error('Unique constraint failed'), { code: 'P2002' }),
    )

    const res = await deliver()

    expect(res.status).toBe(500)
    expect(eventStore.has(EVENT.id)).toBe(false)
  })

  it('returns 500 and keeps the event pending when Stripe does not answer', async () => {
    stripeMock.subscriptions.list.mockRejectedValue(new Error('Request timed out'))

    const res = await deliver()

    expect(res.status).toBe(500)
    expect(txMock.subscription.update).not.toHaveBeenCalled()
    expect(eventStore.has(EVENT.id)).toBe(false)
  })

  it('returns 500 without leaking detail when the lookup fails', async () => {
    prismaMock.stripeEvent.findUnique.mockRejectedValue(new Error(DB_DETAIL))

    const res = await deliver()

    expect(res.status).toBe(500)
    expect(await res.text()).not.toContain(DB_DETAIL)
    expect(txMock.subscription.update).not.toHaveBeenCalled()
  })

  it('returns 500 without leaking detail when the registration fails', async () => {
    prismaMock.stripeEvent.create.mockRejectedValue(new Error(DB_DETAIL))

    const res = await deliver()

    expect(res.status).toBe(500)
    expect(await res.text()).not.toContain(DB_DETAIL)
  })

  it('returns 400 for an invalid signature', async () => {
    stripeMock.webhooks.constructEvent.mockImplementation(() => {
      throw new Error('No signatures found matching the expected signature')
    })

    const res = await deliver()

    expect(res.status).toBe(400)
    expect(prismaMock.stripeEvent.findUnique).not.toHaveBeenCalled()
    expect(txMock.subscription.update).not.toHaveBeenCalled()
  })

  it('returns 400 when the signature header is missing', async () => {
    const res = await deliver(null)

    expect(res.status).toBe(400)
    expect(stripeMock.webhooks.constructEvent).not.toHaveBeenCalled()
  })

  it.each([
    'invoice.payment_succeeded',
    'invoice.payment_failed',
    'customer.subscription.created',
    'customer.subscription.updated',
    'customer.subscription.deleted',
  ])('syncs the customer on %s', async (type) => {
    const res = await receive(type, { id: 'obj_1', customer: 'cus_1' })

    expect(res.status).toBe(200)
    expect(stripeMock.subscriptions.list).toHaveBeenCalledWith(
      expect.objectContaining({ customer: 'cus_1' }),
      expect.anything(),
    )
    expect(txMock.subscription.update).toHaveBeenCalledTimes(1)
  })

  it('accepts an expanded customer object', async () => {
    await receive('customer.subscription.updated', { id: 'sub_1', customer: { id: 'cus_1' } })

    expect(txMock.subscription.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { stripeCustomerId: 'cus_1' } }),
    )
  })

  it('records trialing on a subscription checkout in trial', async () => {
    stripeMock.subscriptions.list.mockResolvedValue({
      data: [stripeSubscription('sub_1', 'trialing', 1_000)],
    })

    const res = await receive('checkout.session.completed', {
      mode: 'subscription',
      customer: 'cus_1',
      subscription: 'sub_1',
    })

    expect(res.status).toBe(200)
    expect(txMock.subscription.update.mock.calls[0][0].data).toMatchObject({
      status: 'trialing',
      plan: 'premium',
    })
  })

  it('writes what Stripe says when an old payload arrives out of order', async () => {
    await receive('customer.subscription.updated', {
      id: 'sub_1',
      customer: 'cus_1',
      status: 'active',
      items: { data: [{ current_period_end: 1, price: { id: 'price_payload' } }] },
    })

    expect(txMock.subscription.update.mock.calls[0][0].data).toEqual({
      stripeSubscriptionId: 'sub_1',
      stripePriceId: 'price_sub_1',
      stripeCurrentPeriodEnd: new Date(PERIOD_END * 1000),
      status: 'canceled',
      plan: 'free',
    })
  })

  it('keeps the new subscription when the old one is canceled', async () => {
    stripeMock.subscriptions.list.mockResolvedValue({
      data: [
        stripeSubscription('sub_new', 'active', 2_000),
        stripeSubscription('sub_old', 'canceled', 1_000),
      ],
    })

    await receive('customer.subscription.deleted', { id: 'sub_old', customer: 'cus_1' })

    expect(txMock.subscription.update.mock.calls[0][0].data).toMatchObject({
      stripeSubscriptionId: 'sub_new',
      status: 'active',
      plan: 'premium',
    })
  })

  it('returns 200 without writing for a customer with no local row', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    txMock.$queryRaw.mockResolvedValue([])

    const res = await receive('customer.subscription.updated', { id: 'sub_1', customer: 'cus_x' })

    expect(res.status).toBe(200)
    expect(txMock.subscription.update).not.toHaveBeenCalled()
  })

  it.each([
    ['payment mode', { mode: 'payment', customer: 'cus_1' }],
    ['no customer', { mode: 'subscription', customer: null }],
  ])('ignores a checkout with %s', async (_, session) => {
    const res = await receive('checkout.session.completed', session)

    expect(res.status).toBe(200)
    expect(prismaMock.$transaction).not.toHaveBeenCalled()
  })
})
