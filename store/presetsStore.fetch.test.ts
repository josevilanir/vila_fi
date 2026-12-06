import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import type { FrontendPreset } from '@/lib/types'
import { usePresetsStore } from './presetsStore'

const EXISTING_PRESET: FrontendPreset = {
  id: 'preset-1',
  name: 'Chuva no Café',
  sounds: { rain: 0.6, cafe: 0.4 },
  radioId: 'lofi-jazz',
  createdAt: '2026-01-01T10:00:00.000Z',
}

const UPDATED_PRESET: FrontendPreset = {
  id: 'preset-2',
  name: 'Lareira Noturna',
  sounds: { fireplace: 0.8 },
  radioId: 'smooth-jazz',
  createdAt: '2026-01-02T22:00:00.000Z',
}

beforeEach(() => {
  usePresetsStore.setState({ presets: [], isLoading: false })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('presetsStore.fetchPresets', () => {
  it('keeps existing presets and resets isLoading to false on 502 HTML response without reading body as JSON', async () => {
    usePresetsStore.setState({ presets: [EXISTING_PRESET] })
    const htmlResponse = new Response('<html><body>502 Bad Gateway</body></html>', {
      status: 502,
      headers: { 'Content-Type': 'text/html' },
    })
    const jsonSpy = vi.spyOn(htmlResponse, 'json')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(htmlResponse))

    await expect(usePresetsStore.getState().fetchPresets()).resolves.toBeUndefined()

    const state = usePresetsStore.getState()
    expect(jsonSpy).not.toHaveBeenCalled()
    expect(state.presets).toEqual([EXISTING_PRESET])
    expect(state.isLoading).toBe(false)
  })

  it('keeps existing presets and resets isLoading to false on 500 plain-text response', async () => {
    usePresetsStore.setState({ presets: [EXISTING_PRESET] })
    const textResponse = new Response('Internal Server Error', {
      status: 500,
      headers: { 'Content-Type': 'text/plain' },
    })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(textResponse))

    await expect(usePresetsStore.getState().fetchPresets()).resolves.toBeUndefined()

    const state = usePresetsStore.getState()
    expect(state.presets).toEqual([EXISTING_PRESET])
    expect(state.isLoading).toBe(false)
  })

  it('keeps existing presets and resets isLoading to false on 503 empty response', async () => {
    usePresetsStore.setState({ presets: [EXISTING_PRESET] })
    const emptyResponse = new Response(null, { status: 503 })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(emptyResponse))

    await expect(usePresetsStore.getState().fetchPresets()).resolves.toBeUndefined()

    const state = usePresetsStore.getState()
    expect(state.presets).toEqual([EXISTING_PRESET])
    expect(state.isLoading).toBe(false)
  })

  it('updates presets and resets isLoading to false on 200 JSON response', async () => {
    usePresetsStore.setState({ presets: [EXISTING_PRESET] })
    const okResponse = new Response(
      JSON.stringify({ data: [UPDATED_PRESET], error: null }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      },
    )
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(okResponse))

    await usePresetsStore.getState().fetchPresets()

    const state = usePresetsStore.getState()
    expect(state.presets).toEqual([UPDATED_PRESET])
    expect(state.isLoading).toBe(false)
  })

  it('keeps existing presets when 200 response carries an API error payload', async () => {
    usePresetsStore.setState({ presets: [EXISTING_PRESET] })
    const errorPayloadResponse = new Response(
      JSON.stringify({
        data: null,
        error: { code: 'INTERNAL_ERROR', message: 'Erro ao carregar presets' },
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      },
    )
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(errorPayloadResponse))

    await usePresetsStore.getState().fetchPresets()

    const state = usePresetsStore.getState()
    expect(state.presets).toEqual([EXISTING_PRESET])
    expect(state.isLoading).toBe(false)
  })
})
