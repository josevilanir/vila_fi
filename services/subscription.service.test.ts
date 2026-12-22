import { describe, it, expect, beforeEach, vi } from 'vitest'

const txMock = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  subscription: { update: vi.fn() },
}))

const prismaMock = vi.hoisted(() => ({ $transaction: vi.fn() }))

const stripeMock = vi.hoisted(() => ({
  subscriptions: { list: vi.fn() },
}))

vi.mock('@/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('@/lib/stripe', () => ({ getStripe: () => stripeMock }))

import { hasOpenSubscription, syncSubscription } from './subscription.service'

const CUSTOMER_ID = 'cus_1'
const PERIOD_END = 1_900_000_000

function stripeSubscription(id: string, status: string, created = 1_000, periodEnd = PERIOD_END) {
  return {
    id,
    status,
    created,
    items: { data: [{ current_period_end: periodEnd, price: { id: `price_${id}` } }] },
  }
}

function stripeHas(...subscriptions: ReturnType<typeof stripeSubscription>[]) {
  stripeMock.subscriptions.list.mockResolvedValue({ data: subscriptions })
}

function writtenData() {
  expect(txMock.subscription.update).toHaveBeenCalledTimes(1)
  return txMock.subscription.update.mock.calls[0][0].data
}

beforeEach(() => {
  vi.resetAllMocks()
  prismaMock.$transaction.mockImplementation(async (run: (tx: typeof txMock) => unknown) => run(txMock))
  txMock.$queryRaw.mockResolvedValue([{ id: 'row_1' }])
  txMock.subscription.update.mockResolvedValue({})
  stripeHas()
})

describe('syncSubscription', () => {
  it('writes the id, price, period end, status and plan read from Stripe', async () => {
    stripeHas(stripeSubscription('sub_1', 'trialing'))

    await syncSubscription(CUSTOMER_ID)

    expect(txMock.subscription.update).toHaveBeenCalledWith({
      where: { stripeCustomerId: CUSTOMER_ID },
      data: {
        stripeSubscriptionId: 'sub_1',
        stripePriceId: 'price_sub_1',
        stripeCurrentPeriodEnd: new Date(PERIOD_END * 1000),
        status: 'trialing',
        plan: 'premium',
      },
    })
  })

  it.each([
    ['active', 'premium'],
    ['past_due', 'premium'],
    ['canceled', 'free'],
    ['unpaid', 'free'],
    ['incomplete', 'free'],
  ])('keeps the real status %s with plan %s', async (status, plan) => {
    stripeHas(stripeSubscription('sub_1', status))

    await syncSubscription(CUSTOMER_ID)

    expect(writtenData()).toMatchObject({ status, plan })
  })

  it.each([
    ['active', 'trialing'],
    ['trialing', 'past_due'],
    ['past_due', 'canceled'],
  ])('prefers %s over a newer %s subscription', async (winner, loser) => {
    stripeHas(stripeSubscription('sub_new', loser, 2_000), stripeSubscription('sub_old', winner, 1_000))

    await syncSubscription(CUSTOMER_ID)

    expect(writtenData()).toMatchObject({ stripeSubscriptionId: 'sub_old', status: winner })
  })

  it('picks the most recent one among the same Premium status', async () => {
    stripeHas(stripeSubscription('sub_old', 'active', 1_000), stripeSubscription('sub_new', 'active', 2_000))

    await syncSubscription(CUSTOMER_ID)

    expect(writtenData()).toMatchObject({ stripeSubscriptionId: 'sub_new' })
  })

  it('picks the most recent one when none is Premium', async () => {
    stripeHas(stripeSubscription('sub_old', 'unpaid', 1_000), stripeSubscription('sub_new', 'canceled', 2_000))

    await syncSubscription(CUSTOMER_ID)

    expect(writtenData()).toMatchObject({ stripeSubscriptionId: 'sub_new', status: 'canceled' })
  })

  it('leaves the customer free and inactive when Stripe has no subscription', async () => {
    await syncSubscription(CUSTOMER_ID)

    expect(writtenData()).toEqual({
      stripeSubscriptionId: null,
      stripePriceId: null,
      stripeCurrentPeriodEnd: null,
      status: 'inactive',
      plan: 'free',
    })
  })

  it('lists every status of the customer with a bounded call', async () => {
    await syncSubscription(CUSTOMER_ID)

    expect(stripeMock.subscriptions.list).toHaveBeenCalledWith(
      { customer: CUSTOMER_ID, status: 'all', limit: 100 },
      { timeout: 10_000, maxNetworkRetries: 0 },
    )
  })

  it('writes nothing and rejects when Stripe fails', async () => {
    stripeMock.subscriptions.list.mockRejectedValue(new Error('Request timed out'))

    await expect(syncSubscription(CUSTOMER_ID)).rejects.toThrow('Request timed out')
    expect(txMock.subscription.update).not.toHaveBeenCalled()
  })

  it('removes Premium when the customer no longer exists in Stripe', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    stripeMock.subscriptions.list.mockRejectedValue(
      Object.assign(new Error('No such customer'), { code: 'resource_missing' }),
    )

    await syncSubscription(CUSTOMER_ID)

    expect(writtenData()).toMatchObject({ status: 'inactive', plan: 'free' })
  })

  it('locks the customer row before asking Stripe', async () => {
    let grantLock: (rows: { id: string }[]) => void = () => {}
    txMock.$queryRaw.mockReturnValue(new Promise((resolve) => { grantLock = resolve }))
    const sync = syncSubscription(CUSTOMER_ID)
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(txMock.$queryRaw).toHaveBeenCalledTimes(1)
    expect(stripeMock.subscriptions.list).not.toHaveBeenCalled()

    grantLock([{ id: 'row_1' }])
    await sync
    expect(stripeMock.subscriptions.list).toHaveBeenCalledTimes(1)

    const [sql, ...values] = txMock.$queryRaw.mock.calls[0]
    expect(sql.join('?')).toContain('FROM "Subscription" WHERE "stripeCustomerId" = ? FOR UPDATE')
    expect(values).toEqual([CUSTOMER_ID])
  })

  it('gives the transaction more time than the Stripe call', async () => {
    await syncSubscription(CUSTOMER_ID)

    const [, options] = prismaMock.$transaction.mock.calls[0]
    expect(options.timeout).toBeGreaterThan(10_000)
    expect(options.maxWait).toBeGreaterThan(0)
  })

  it('writes nothing and warns without identifiers when there is no local row', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    txMock.$queryRaw.mockResolvedValue([])

    await expect(syncSubscription(CUSTOMER_ID)).resolves.toBeUndefined()

    expect(stripeMock.subscriptions.list).not.toHaveBeenCalled()
    expect(txMock.subscription.update).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0].join(' ')).not.toContain(CUSTOMER_ID)
  })
})

describe('hasOpenSubscription', () => {
  it.each(['active', 'trialing', 'past_due', 'unpaid'])('is true for %s', async (status) => {
    stripeHas(stripeSubscription('sub_old', 'canceled'), stripeSubscription('sub_1', status))

    await expect(hasOpenSubscription(CUSTOMER_ID)).resolves.toBe(true)
  })

  it.each(['canceled', 'incomplete', 'incomplete_expired'])('is false for %s', async (status) => {
    stripeHas(stripeSubscription('sub_1', status))

    await expect(hasOpenSubscription(CUSTOMER_ID)).resolves.toBe(false)
  })

  it('rejects when Stripe fails, so no second checkout is opened blindly', async () => {
    stripeMock.subscriptions.list.mockRejectedValue(new Error('Request timed out'))

    await expect(hasOpenSubscription(CUSTOMER_ID)).rejects.toThrow('Request timed out')
  })
})
