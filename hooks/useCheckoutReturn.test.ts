import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { StrictMode } from 'react'
import { useAuthStore } from '@/store/authStore'
import { useCheckoutReturn } from './useCheckoutReturn'

const INTERVAL_MS = 2000
const MAX_ATTEMPTS = 15
const WELL_PAST_THE_LAST_ATTEMPT_MS = INTERVAL_MS * MAX_ATTEMPTS * 3

const fetchMock = vi.fn()

function me(subscription: object | null) {
  return { json: async () => ({ data: { id: 'user_1', subscription }, error: null }) }
}

const FREE = me(null)
const PREMIUM = me({
  plan: 'premium',
  status: 'active',
  stripeCurrentPeriodEnd: '2999-01-01T00:00:00.000Z',
})

function visit(path: string) {
  window.history.replaceState(null, '', path)
}

function currentPath() {
  const { pathname, search, hash } = window.location
  return `${pathname}${search}${hash}`
}

function advance(ms: number) {
  return act(() => vi.advanceTimersByTimeAsync(ms))
}

beforeEach(() => {
  vi.useFakeTimers()
  fetchMock.mockReset()
  fetchMock.mockResolvedValue(FREE)
  vi.stubGlobal('fetch', fetchMock)
  useAuthStore.setState({ user: null, subscription: null })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  visit('/')
})

describe('useCheckoutReturn', () => {
  it.each(['/app', '/app?checkout=other&radio=lofi', '/app?checkout='])(
    'does nothing on %s',
    async (path) => {
      visit(path)

      const { result } = renderHook(() => useCheckoutReturn())
      await advance(WELL_PAST_THE_LAST_ATTEMPT_MS)

      expect(result.current.status).toBeNull()
      expect(currentPath()).toBe(path)
      expect(fetchMock).not.toHaveBeenCalled()
    },
  )

  it('removes only the checkout parameter, keeping the others and the hash', () => {
    visit('/app?sounds=rain%3A0.5&checkout=success&radio=lofi#timer')

    const entries = window.history.length

    renderHook(() => useCheckoutReturn())

    expect(currentPath()).toBe('/app?sounds=rain%3A0.5&radio=lofi#timer')
    expect(window.history.length).toBe(entries)
  })

  it('reports a canceled checkout without asking for the session', async () => {
    visit('/app?checkout=canceled')

    const { result } = renderHook(() => useCheckoutReturn())
    await advance(WELL_PAST_THE_LAST_ATTEMPT_MS)

    expect(result.current.status).toBe('canceled')
    expect(currentPath()).toBe('/app')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('confirms only once the subscription becomes Premium', async () => {
    fetchMock.mockResolvedValueOnce(FREE).mockResolvedValueOnce(FREE).mockResolvedValue(PREMIUM)
    visit('/app?checkout=success')

    const { result } = renderHook(() => useCheckoutReturn())
    expect(result.current.status).toBe('confirming')

    await advance(0)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/auth/me', expect.anything())
    expect(result.current.status).toBe('confirming')

    await advance(INTERVAL_MS - 1)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await advance(1)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(result.current.status).toBe('confirming')

    await advance(INTERVAL_MS)
    expect(result.current.status).toBe('confirmed')

    await advance(WELL_PAST_THE_LAST_ATTEMPT_MS)
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('reports a delay after the last attempt and stops asking', async () => {
    visit('/app?checkout=success')

    const { result } = renderHook(() => useCheckoutReturn())
    await advance(INTERVAL_MS * (MAX_ATTEMPTS - 2))
    expect(fetchMock).toHaveBeenCalledTimes(MAX_ATTEMPTS - 1)
    expect(result.current.status).toBe('confirming')

    await advance(INTERVAL_MS)
    expect(result.current.status).toBe('delayed')

    await advance(WELL_PAST_THE_LAST_ATTEMPT_MS)
    expect(fetchMock).toHaveBeenCalledTimes(MAX_ATTEMPTS)
  })

  it.each(['canceled', 'incomplete', 'unpaid'])('never confirms a %s subscription', async (status) => {
    fetchMock.mockResolvedValue(
      me({ plan: 'premium', status, stripeCurrentPeriodEnd: '2999-01-01T00:00:00.000Z' }),
    )
    visit('/app?checkout=success')

    const { result } = renderHook(() => useCheckoutReturn())
    await advance(WELL_PAST_THE_LAST_ATTEMPT_MS)

    expect(result.current.status).toBe('delayed')
  })

  it('asks to sign in when nobody is signed in after the last attempt', async () => {
    fetchMock.mockResolvedValue({
      json: async () => ({ data: null, error: { code: 'UNAUTHORIZED', message: 'Não autorizado' } }),
    })
    visit('/app?checkout=success')

    const { result } = renderHook(() => useCheckoutReturn())
    await advance(WELL_PAST_THE_LAST_ATTEMPT_MS)

    expect(result.current.status).toBe('signedOut')
  })

  it('keeps trying when a request fails', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue(PREMIUM)
    visit('/app?checkout=success')

    const { result } = renderHook(() => useCheckoutReturn())
    await advance(INTERVAL_MS)

    expect(result.current.status).toBe('confirmed')
  })

  it('waits for the pending request before scheduling the next one', async () => {
    let answer: (value: unknown) => void = () => {}
    fetchMock.mockReturnValueOnce(new Promise((resolve) => { answer = resolve }))
    visit('/app?checkout=success')

    renderHook(() => useCheckoutReturn())
    await advance(INTERVAL_MS * 5)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await act(async () => answer(FREE))
    await advance(INTERVAL_MS)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('stops polling on unmount, even with a request in flight', async () => {
    let answer: (value: unknown) => void = () => {}
    fetchMock.mockReturnValueOnce(new Promise((resolve) => { answer = resolve }))
    visit('/app?checkout=success')

    const { unmount } = renderHook(() => useCheckoutReturn())
    await advance(0)
    unmount()
    await act(async () => answer(FREE))
    await advance(WELL_PAST_THE_LAST_ATTEMPT_MS)

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('stops polling and clears the status when dismissed', async () => {
    visit('/app?checkout=success')

    const { result } = renderHook(() => useCheckoutReturn())
    await advance(0)
    act(() => result.current.dismiss())
    await advance(WELL_PAST_THE_LAST_ATTEMPT_MS)

    expect(result.current.status).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('keeps the status and a single polling loop under StrictMode', async () => {
    visit('/app?checkout=success&radio=lofi')

    const { result } = renderHook(() => useCheckoutReturn(), { wrapper: StrictMode })
    expect(result.current.status).toBe('confirming')
    expect(currentPath()).toBe('/app?radio=lofi')

    await advance(0)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await advance(WELL_PAST_THE_LAST_ATTEMPT_MS)
    expect(fetchMock).toHaveBeenCalledTimes(MAX_ATTEMPTS)
    expect(result.current.status).toBe('delayed')
  })
})
