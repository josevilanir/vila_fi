import { describe, it, expect, beforeEach, vi } from 'vitest'
import { NextRequest } from 'next/server'

const eventStore = vi.hoisted(() => new Map<string, { id: string; type: string }>())

const prismaMock = vi.hoisted(() => ({
  stripeEvent: {
    findUnique: vi.fn(),
    create: vi.fn(),
  },
  subscription: {
    update: vi.fn(),
  },
}))

const stripeMock = vi.hoisted(() => ({
  webhooks: { constructEvent: vi.fn() },
}))

vi.mock('@/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('@/lib/stripe', () => ({ getStripe: () => stripeMock }))

import { POST } from './route'

const EVENT = {
  id: 'evt_1',
  type: 'customer.subscription.deleted',
  data: { object: { id: 'sub_1' } },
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
  prismaMock.subscription.update.mockResolvedValue({})
})

describe('POST /api/v1/stripe/webhook', () => {
  it('falha, depois nova entrega: processes the event on the second delivery', async () => {
    prismaMock.subscription.update.mockRejectedValueOnce(new Error(DB_DETAIL))

    const first = await deliver()

    expect(first.status).toBe(500)
    expect(eventStore.has(EVENT.id)).toBe(false)

    const second = await deliver()

    expect(second.status).toBe(200)
    expect(prismaMock.subscription.update).toHaveBeenCalledTimes(2)
    expect(eventStore.has(EVENT.id)).toBe(true)
  })

  it('returns 200 without reprocessing an event already completed', async () => {
    eventStore.set(EVENT.id, { id: EVENT.id, type: EVENT.type })

    const res = await deliver()

    expect(res.status).toBe(200)
    expect(prismaMock.subscription.update).not.toHaveBeenCalled()
  })

  it('returns 200 when another delivery registers the event first (P2002)', async () => {
    prismaMock.subscription.update.mockImplementation(async () => {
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
    prismaMock.subscription.update.mockRejectedValueOnce(
      Object.assign(new Error('Unique constraint failed'), { code: 'P2002' }),
    )

    const res = await deliver()

    expect(res.status).toBe(500)
    expect(eventStore.has(EVENT.id)).toBe(false)
  })

  it('returns 500 without leaking detail when the lookup fails', async () => {
    prismaMock.stripeEvent.findUnique.mockRejectedValue(new Error(DB_DETAIL))

    const res = await deliver()

    expect(res.status).toBe(500)
    expect(await res.text()).not.toContain(DB_DETAIL)
    expect(prismaMock.subscription.update).not.toHaveBeenCalled()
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
    expect(prismaMock.subscription.update).not.toHaveBeenCalled()
  })

  it('returns 400 when the signature header is missing', async () => {
    const res = await deliver(null)

    expect(res.status).toBe(400)
    expect(stripeMock.webhooks.constructEvent).not.toHaveBeenCalled()
  })
})
