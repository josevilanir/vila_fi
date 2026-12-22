import { describe, it, expect, beforeEach, vi } from 'vitest'
import { useAuthStore } from './authStore'

const RESET = { user: null, subscription: null, isLoading: false }

const mockUser = { id: '1', email: 'a@b.com', name: 'Ada', createdAt: new Date(), updatedAt: new Date() }

function mockFetch(body: object, status = 200) {
  return vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
}

beforeEach(() => {
  useAuthStore.setState(RESET)
  vi.restoreAllMocks()
})

describe('authStore', () => {
  describe('login', () => {
    it('stores user on success', async () => {
      vi.stubGlobal('fetch', mockFetch({ data: { user: mockUser }, error: null }))
      await useAuthStore.getState().login('a@b.com', 'password')
      const s = useAuthStore.getState()
      expect(s.user).toMatchObject({ id: mockUser.id, email: mockUser.email, name: mockUser.name })
      expect(s.isLoading).toBe(false)
    })

    it('throws and resets isLoading on API error', async () => {
      vi.stubGlobal(
        'fetch',
        mockFetch({ data: null, error: { code: 'INVALID_CREDENTIALS', message: 'E-mail ou senha inválidos' } }),
      )
      await expect(useAuthStore.getState().login('a@b.com', 'wrong')).rejects.toThrow()
      expect(useAuthStore.getState().isLoading).toBe(false)
    })
  })

  describe('register', () => {
    it('stores user on success', async () => {
      vi.stubGlobal('fetch', mockFetch({ data: { user: mockUser }, error: null }, 201))
      await useAuthStore.getState().register('a@b.com', 'password', 'Ada')
      expect(useAuthStore.getState().user).toMatchObject({ email: mockUser.email })
    })
  })

  describe('logout', () => {
    it('clears user and subscription', async () => {
      vi.stubGlobal('fetch', mockFetch({ data: null, error: null }))
      useAuthStore.setState({ user: mockUser, subscription: null })
      await useAuthStore.getState().logout()
      const s = useAuthStore.getState()
      expect(s.user).toBeNull()
      expect(s.subscription).toBeNull()
    })
  })

  describe('restoreSession', () => {
    it('calls /api/v1/auth/me and stores user when cookie is valid', async () => {
      vi.stubGlobal(
        'fetch',
        mockFetch({ data: { ...mockUser, subscription: null }, error: null }),
      )
      await useAuthStore.getState().restoreSession()
      expect(useAuthStore.getState().user).not.toBeNull()
    })

    it('gives up on a request that never answers', async () => {
      const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort())
      vi.stubGlobal('fetch', vi.fn(async (_path: string, init: RequestInit) => init.signal?.throwIfAborted()))

      await useAuthStore.getState().restoreSession()

      expect(timeout).toHaveBeenCalledWith(10_000)
      expect(useAuthStore.getState().user).toBeNull()
    })

    it('ignores an older answer that arrives after a newer one', async () => {
      const answers: ((res: unknown) => void)[] = []
      vi.stubGlobal('fetch', vi.fn(() => new Promise((resolve) => answers.push(resolve))))
      const reply = (plan: string) => ({ json: async () => ({ data: { ...mockUser, subscription: { plan } }, error: null }) })

      const older = useAuthStore.getState().restoreSession()
      const newer = useAuthStore.getState().restoreSession()
      answers[1](reply('premium'))
      await newer
      answers[0](reply('free'))
      await older

      expect(useAuthStore.getState().subscription?.plan).toBe('premium')
    })

    it('stays signed out when an answer arrives after the logout', async () => {
      let answer: (res: unknown) => void = () => {}
      vi.stubGlobal('fetch', vi.fn((path: string) =>
        path.endsWith('/me') ? new Promise((resolve) => { answer = resolve }) : Promise.resolve({}),
      ))

      const pending = useAuthStore.getState().restoreSession()
      await useAuthStore.getState().logout()
      answer({ json: async () => ({ data: { ...mockUser, subscription: null }, error: null }) })
      await pending

      expect(useAuthStore.getState().user).toBeNull()
    })

    it('leaves user null when the server returns an auth error', async () => {
      vi.stubGlobal('fetch', mockFetch({ data: null, error: { code: 'UNAUTHORIZED', message: 'Não autorizado' } }))
      await useAuthStore.getState().restoreSession()
      expect(useAuthStore.getState().user).toBeNull()
    })
  })
})
