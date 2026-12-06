import { describe, it, expect, vi, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import { withAuth } from './route-handler'
import { signToken } from './auth'
import { SESSION_COOKIE } from './getAuthUser'
import { AppError } from './errors'

const USER = { userId: 'user-123', email: 'ana@example.com' }

function requestWithSession(token?: string, path = '/api/v1/things'): NextRequest {
  const headers = token ? { cookie: `${SESSION_COOKIE}=${token}` } : undefined
  return new NextRequest(`http://localhost:3000${path}`, { method: 'GET', headers })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('withAuth', () => {
  describe('without a valid session', () => {
    it('responds 401 UNAUTHORIZED when the request has no session cookie', async () => {
      const handler = vi.fn()
      const route = withAuth(handler)

      const res = await route(requestWithSession())

      expect(res.status).toBe(401)
      expect(await res.json()).toEqual({
        data: null,
        error: { code: 'UNAUTHORIZED', message: 'Não autorizado' },
      })
      expect(handler).not.toHaveBeenCalled()
    })

    it('responds 401 when the session cookie holds a token that is not a valid JWT', async () => {
      const handler = vi.fn()
      const route = withAuth(handler)

      const res = await route(requestWithSession('not-a-real-token'))

      expect(res.status).toBe(401)
      expect(handler).not.toHaveBeenCalled()
    })
  })

  describe('with a valid session', () => {
    it('calls the handler with the request, the token user and the context, and returns its response', async () => {
      const token = signToken(USER)
      const ctx = { params: Promise.resolve({ id: 'abc' }) }
      const handler = vi.fn(async () => Response.json({ data: 'ok' }, { status: 201 }))
      const route = withAuth(handler)
      const req = requestWithSession(token)

      const res = await route(req, ctx)

      expect(res.status).toBe(201)
      expect(await res.json()).toEqual({ data: 'ok' })
      expect(handler).toHaveBeenCalledTimes(1)
      const [calledReq, calledUser, calledCtx] = handler.mock.calls[0] as unknown as [
        NextRequest,
        typeof USER,
        typeof ctx,
      ]
      expect(calledReq).toBe(req)
      expect(calledUser).toMatchObject(USER)
      expect(calledCtx).toBe(ctx)
    })

    it('accepts the token through the Authorization Bearer header as well', async () => {
      const token = signToken(USER)
      const handler = vi.fn(async (_req: NextRequest, user: typeof USER) =>
        Response.json({ userId: user.userId }),
      )
      const route = withAuth(handler)
      const req = new NextRequest('http://localhost:3000/api/v1/things', {
        headers: { authorization: `Bearer ${token}` },
      })

      const res = await route(req)

      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({ userId: USER.userId })
    })

    it('responds with the status and code of an AppError thrown by the handler', async () => {
      const token = signToken(USER)
      const route = withAuth(async () => {
        throw new AppError('NOT_FOUND', 'Recurso não encontrado', 404)
      })

      const res = await route(requestWithSession(token))

      expect(res.status).toBe(404)
      expect(await res.json()).toEqual({
        data: null,
        error: { code: 'NOT_FOUND', message: 'Recurso não encontrado' },
      })
    })

    it('responds 500 INTERNAL_ERROR without leaking the message of an unexpected error', async () => {
      const token = signToken(USER)
      const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
      const secretMessage = 'connection to db-internal-host:5432 refused'
      const route = withAuth(async () => {
        throw new Error(secretMessage)
      })

      const res = await route(requestWithSession(token, '/api/v1/things'))
      const body = await res.json()

      expect(res.status).toBe(500)
      expect(body).toEqual({
        data: null,
        error: { code: 'INTERNAL_ERROR', message: 'Erro interno' },
      })
      expect(JSON.stringify(body)).not.toContain(secretMessage)
      expect(logged).toHaveBeenCalledWith('[GET /api/v1/things]', expect.any(Error))
    })

    it('responds 500 when the handler rejects with a non-Error value', async () => {
      const token = signToken(USER)
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const route = withAuth(async () => {
        throw 'boom'
      })

      const res = await route(requestWithSession(token))

      expect(res.status).toBe(500)
      expect((await res.json()).error.code).toBe('INTERNAL_ERROR')
    })
  })
})
