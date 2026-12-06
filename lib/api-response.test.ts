import { describe, it, expect } from 'vitest'
import { ok, err } from './api-response'

describe('ok', () => {
  it('returns status 200 by default with { data, error: null }', async () => {
    const payload = { id: 'preset-1', name: 'Rainy Cafe' }

    const res = ok(payload)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('application/json')
    expect(body).toEqual({ data: payload, error: null })
  })

  it('returns status 201 when explicitly requested', async () => {
    const payload = { id: 'preset-2', name: 'Night Study' }

    const res = ok(payload, 201)
    const body = await res.json()

    expect(res.status).toBe(201)
    expect(body).toEqual({ data: payload, error: null })
  })

  it('preserves array payloads in data', async () => {
    const items = [{ id: '1' }, { id: '2' }]

    const res = ok(items)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body).toEqual({ data: items, error: null })
  })

  it('preserves falsy data values without dropping the envelope fields', async () => {
    const resNull = ok(null)
    const resFalse = ok(false)

    expect(resNull.status).toBe(200)
    expect(await resNull.json()).toEqual({ data: null, error: null })

    expect(resFalse.status).toBe(200)
    expect(await resFalse.json()).toEqual({ data: false, error: null })
  })
})

describe('err', () => {
  it('returns { data: null, error: { code, message } } with the requested status', async () => {
    const res = err('VALIDATION_ERROR', 'Invalid payload', 400)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(res.headers.get('content-type')).toContain('application/json')
    expect(body).toEqual({
      data: null,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid payload',
      },
    })
  })

  it.each([
    { code: 'UNAUTHORIZED', message: 'Authentication required', status: 401 },
    { code: 'NOT_FOUND', message: 'Preset not found', status: 404 },
    { code: 'INTERNAL_ERROR', message: 'Unexpected server error', status: 500 },
  ])('forwards status $status with code $code and message', async ({ code, message, status }) => {
    const res = err(code, message, status)
    const body = await res.json()

    expect(res.status).toBe(status)
    expect(body).toEqual({
      data: null,
      error: { code, message },
    })
  })
})
