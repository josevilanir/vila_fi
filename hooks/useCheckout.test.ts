import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useCheckout } from './useCheckout'

const CHECKOUT_PATH = '/api/v1/stripe/create-checkout'
const PORTAL_PATH = '/api/v1/stripe/portal'
const EXISTS_MESSAGE = 'Você já tem uma assinatura.'

const fetchMock = vi.fn()
let location: { href: string }

function reply(data: unknown, error: { code: string; message: string } | null = null) {
  return { json: async () => ({ data, error }) }
}

async function start() {
  const hook = renderHook(() => useCheckout())
  await act(() => hook.result.current.startCheckout())
  return hook.result
}

beforeEach(() => {
  fetchMock.mockReset()
  location = { href: '' }
  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('location', location)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useCheckout', () => {
  it('asks for the monthly plan and redirects to the checkout', async () => {
    fetchMock.mockResolvedValue(reply({ checkoutUrl: 'https://checkout.stripe.test/s' }))

    const result = await start()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith(CHECKOUT_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: 'monthly' }),
    })
    expect(location.href).toBe('https://checkout.stripe.test/s')
    expect(result.current.loading).toBe(true)
    expect(result.current.error).toBeNull()
  })

  it('is loading while the request is pending', async () => {
    fetchMock.mockReturnValue(new Promise(() => {}))
    const { result } = renderHook(() => useCheckout())

    act(() => {
      void result.current.startCheckout()
    })

    expect(result.current.loading).toBe(true)
  })

  it('opens the customer portal when a subscription already exists', async () => {
    fetchMock
      .mockResolvedValueOnce(reply(null, { code: 'SUBSCRIPTION_EXISTS', message: EXISTS_MESSAGE }))
      .mockResolvedValueOnce(reply({ portalUrl: 'https://portal.stripe.test/p' }))

    const result = await start()

    expect(fetchMock).toHaveBeenLastCalledWith(PORTAL_PATH, { method: 'POST' })
    expect(location.href).toBe('https://portal.stripe.test/p')
    expect(result.current.error).toBeNull()
  })

  it.each([
    ['answers an error', () => Promise.resolve(reply(null, { code: 'INTERNAL_ERROR', message: 'Erro interno' }))],
    ['is unreachable', () => Promise.reject(new TypeError('Failed to fetch'))],
  ])('shows the existing subscription message when the portal %s', async (_, portal) => {
    fetchMock
      .mockResolvedValueOnce(reply(null, { code: 'SUBSCRIPTION_EXISTS', message: EXISTS_MESSAGE }))
      .mockImplementationOnce(portal)

    const result = await start()

    expect(result.current.error).toBe(EXISTS_MESSAGE)
    expect(result.current.loading).toBe(false)
    expect(location.href).toBe('')
  })

  it('shows the message of any other API error without opening the portal', async () => {
    fetchMock.mockResolvedValue(reply(null, { code: 'UNAUTHORIZED', message: 'Não autorizado' }))

    const result = await start()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(result.current.error).toBe('Não autorizado')
    expect(result.current.loading).toBe(false)
  })

  it('shows a generic message when the request fails', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))

    const result = await start()

    expect(result.current.error).toBe('Erro ao iniciar checkout')
    expect(result.current.loading).toBe(false)
    expect(location.href).toBe('')
  })

  it('releases the button when the browser restores the page on back', async () => {
    fetchMock.mockResolvedValue(reply({ checkoutUrl: 'https://checkout.stripe.test/s' }))
    const result = await start()

    act(() => {
      window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))
    })

    expect(result.current.loading).toBe(false)
  })

  it('shows a generic message when the API answers without a checkout URL', async () => {
    fetchMock.mockResolvedValue(reply({ checkoutUrl: null }))

    const result = await start()

    expect(result.current.error).toBe('Erro ao iniciar checkout')
    expect(location.href).toBe('')
  })

  it('clears the previous error on a new attempt', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    const result = await start()
    fetchMock.mockReturnValue(new Promise(() => {}))

    act(() => {
      void result.current.startCheckout()
    })

    expect(result.current.error).toBeNull()
  })
})
