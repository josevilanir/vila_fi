import { describe, it, expect, beforeEach, vi } from 'vitest'
import { NextRequest } from 'next/server'

const envMock = vi.hoisted(() => ({
  JWT_SECRET: 'test-secret-key-for-vitest-at-least-32-chars!',
  JWT_EXPIRES_IN: '1h',
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  STRIPE_PRICE_ID_MONTHLY: 'price_monthly' as string | undefined,
}))

const prismaMock = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  subscription: { findUnique: vi.fn(), create: vi.fn() },
}))

const stripeMock = vi.hoisted(() => ({
  customers: { create: vi.fn() },
  subscriptions: { list: vi.fn() },
  checkout: { sessions: { create: vi.fn() } },
}))

vi.mock('@/lib/env', () => ({ env: envMock }))
vi.mock('@/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('@/lib/stripe', () => ({ getStripe: () => stripeMock }))

import { signToken } from '@/lib/auth'
import { SESSION_COOKIE } from '@/lib/getAuthUser'
import { POST } from './route'

const CHECKOUT_URL = 'https://checkout.stripe.test/session'

function checkout(body: unknown, { authenticated = true } = {}) {
  const headers = new Headers({ 'Content-Type': 'application/json' })
  if (authenticated) {
    const token = signToken({ userId: 'user_1', email: 'ana@example.com' })
    headers.set('Cookie', `${SESSION_COOKIE}=${token}`)
  }
  return POST(
    new NextRequest('http://localhost:3000/api/v1/stripe/create-checkout', {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    }),
  )
}

function expectNoStripeCall() {
  expect(stripeMock.customers.create).not.toHaveBeenCalled()
  expect(stripeMock.subscriptions.list).not.toHaveBeenCalled()
  expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled()
}

beforeEach(() => {
  vi.resetAllMocks()
  envMock.STRIPE_PRICE_ID_MONTHLY = 'price_monthly'
  prismaMock.user.findUnique.mockResolvedValue({
    id: 'user_1',
    email: 'ana@example.com',
    name: 'Ana',
    createdAt: new Date(),
    updatedAt: new Date(),
  })
  prismaMock.subscription.findUnique.mockResolvedValue({ stripeCustomerId: 'cus_1' })
  stripeMock.subscriptions.list.mockResolvedValue({ data: [] })
  stripeMock.checkout.sessions.create.mockResolvedValue({ url: CHECKOUT_URL })
})

describe('POST /api/v1/stripe/create-checkout', () => {
  it('creates the session with the monthly price chosen by the server', async () => {
    const res = await checkout({ plan: 'monthly' })

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ data: { checkoutUrl: CHECKOUT_URL }, error: null })
    expect(stripeMock.checkout.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        customer: 'cus_1',
        line_items: [{ price: 'price_monthly', quantity: 1 }],
      }),
    )
  })

  it('sends the person back to the app after paying or giving up', async () => {
    await checkout({ plan: 'monthly' })

    expect(stripeMock.checkout.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        success_url: 'http://localhost:3000/app?checkout=success',
        cancel_url: 'http://localhost:3000/app?checkout=canceled',
      }),
    )
  })

  it('creates the Stripe customer with the e-mail stored for the user', async () => {
    prismaMock.subscription.findUnique.mockResolvedValue(null)
    stripeMock.customers.create.mockResolvedValue({ id: 'cus_new' })

    const res = await checkout({ plan: 'monthly' })

    expect(res.status).toBe(200)
    expect(stripeMock.customers.create).toHaveBeenCalledWith({
      email: 'ana@example.com',
      metadata: { userId: 'user_1' },
    })
  })

  it.each([
    ['an unknown plan', { plan: 'annual' }],
    ['a priceId sent by the client', { priceId: 'price_cheap' }],
    ['a priceId alongside the plan', { plan: 'monthly', priceId: 'price_cheap' }],
    ['no body', null],
  ])('rejects %s with 400 without calling Stripe', async (_, body) => {
    const res = await checkout(body)

    expect(res.status).toBe(400)
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR')
    expectNoStripeCall()
  })

  it.each(['active', 'trialing', 'past_due', 'unpaid', 'paused'])(
    'refuses a customer whose subscription is %s with 409 and no new session',
    async (status) => {
      stripeMock.subscriptions.list.mockResolvedValue({ data: [{ status: 'canceled' }, { status }] })

      const res = await checkout({ plan: 'monthly' })

      expect(res.status).toBe(409)
      const { error } = await res.json()
      expect(error.code).toBe('SUBSCRIPTION_EXISTS')
      expect(error.message).toContain('assinatura')
      expect(stripeMock.subscriptions.list).toHaveBeenCalledWith(
        expect.objectContaining({ customer: 'cus_1', status: 'all' }),
        expect.anything(),
      )
      expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled()
    },
  )

  it('opens no session when Stripe cannot confirm the existing subscriptions', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    stripeMock.subscriptions.list.mockRejectedValue(new Error('stripe detail'))

    const res = await checkout({ plan: 'monthly' })

    expect(res.status).toBe(500)
    expect(await res.text()).not.toContain('stripe detail')
    expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled()
  })

  it('lets a customer with only a canceled subscription subscribe again', async () => {
    stripeMock.subscriptions.list.mockResolvedValue({ data: [{ status: 'canceled' }] })

    const res = await checkout({ plan: 'monthly' })

    expect(res.status).toBe(200)
    expect(stripeMock.checkout.sessions.create).toHaveBeenCalledTimes(1)
  })

  it('answers a generic 500 and logs the variable name when the price is not configured', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    envMock.STRIPE_PRICE_ID_MONTHLY = undefined

    const res = await checkout({ plan: 'monthly' })

    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({
      data: null,
      error: { code: 'INTERNAL_ERROR', message: 'Erro interno' },
    })
    expect(error.mock.calls.flat().join(' ')).toContain('STRIPE_PRICE_ID_MONTHLY')
    expectNoStripeCall()
  })

  it('answers 401 without a login', async () => {
    const res = await checkout({ plan: 'monthly' }, { authenticated: false })

    expect(res.status).toBe(401)
    expectNoStripeCall()
  })
})
