import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { RADIO_STATIONS } from '@/data/radios'
import type { FrontendPreset } from '@/lib/types'
import { useAmbientStore } from './ambientStore'
import { usePresetsStore } from './presetsStore'
import { useRadioStore } from './radioStore'

const FIRST_STATION_ID = RADIO_STATIONS[0].id

const PRESET_RAIN: FrontendPreset = {
  id: 'preset-1',
  name: 'Chuva no Café',
  sounds: { rain: 0.6, cafe: 0.4 },
  radioId: 'lofi-jazz',
  createdAt: '2026-01-01T10:00:00.000Z',
}

const PRESET_FIREPLACE: FrontendPreset = {
  id: 'preset-2',
  name: 'Lareira Noturna',
  sounds: { fireplace: 0.8, wind: 0.3 },
  radioId: 'smooth-jazz',
  createdAt: '2026-01-02T22:00:00.000Z',
}

function createJsonResponse(body: object, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function mockFetch(body: object, status = 200) {
  return vi.fn().mockResolvedValue(createJsonResponse(body, status))
}

beforeEach(() => {
  usePresetsStore.setState({ presets: [], isLoading: false })
  useAmbientStore.setState({ volumes: {} })
  useRadioStore.setState({
    stationId: FIRST_STATION_ID,
    isPlaying: false,
    volume: 0.7,
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('presetsStore', () => {
  describe('fetchPresets', () => {
    it('loads presets on success and resets isLoading to false', async () => {
      const fetchMock = mockFetch({
        data: [PRESET_RAIN, PRESET_FIREPLACE],
        error: null,
      })
      vi.stubGlobal('fetch', fetchMock)

      await usePresetsStore.getState().fetchPresets()

      const state = usePresetsStore.getState()
      expect(fetchMock).toHaveBeenCalledWith('/api/v1/presets')
      expect(state.presets).toEqual([PRESET_RAIN, PRESET_FIREPLACE])
      expect(state.isLoading).toBe(false)
    })

    it('sets isLoading to true while fetching and back to false when finished', async () => {
      let resolveFetch!: (res: Response) => void
      const pendingFetch = vi.fn(
        () => new Promise<Response>((resolve) => { resolveFetch = resolve }),
      )
      vi.stubGlobal('fetch', pendingFetch)

      const request = usePresetsStore.getState().fetchPresets()
      expect(usePresetsStore.getState().isLoading).toBe(true)

      resolveFetch(createJsonResponse({ data: [PRESET_RAIN], error: null }))
      await request

      expect(usePresetsStore.getState().isLoading).toBe(false)
      expect(usePresetsStore.getState().presets).toEqual([PRESET_RAIN])
    })

    it('keeps existing presets and resets isLoading to false on API error response', async () => {
      usePresetsStore.setState({ presets: [PRESET_RAIN] })
      vi.stubGlobal(
        'fetch',
        mockFetch(
          { data: null, error: { code: 'UNAUTHORIZED', message: 'Não autorizado' } },
          401,
        ),
      )

      await usePresetsStore.getState().fetchPresets()

      const state = usePresetsStore.getState()
      expect(state.presets).toEqual([PRESET_RAIN])
      expect(state.isLoading).toBe(false)
    })

    it('resets isLoading to false when fetch rejects', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Falha de rede')))

      await expect(usePresetsStore.getState().fetchPresets()).rejects.toThrow('Falha de rede')
      expect(usePresetsStore.getState().isLoading).toBe(false)
    })
  })

  describe('savePreset', () => {
    it('sends current ambient and radio state and prepends the saved preset', async () => {
      usePresetsStore.setState({ presets: [PRESET_RAIN] })
      useAmbientStore.getState().setAllVolumes({ fireplace: 0.8, wind: 0.3 })
      useRadioStore.getState().setStation('smooth-jazz')

      const fetchMock = mockFetch({ data: PRESET_FIREPLACE, error: null }, 201)
      vi.stubGlobal('fetch', fetchMock)

      await usePresetsStore.getState().savePreset('Lareira Noturna')

      expect(fetchMock).toHaveBeenCalledWith('/api/v1/presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Lareira Noturna',
          sounds: { fireplace: 0.8, wind: 0.3 },
          radioId: 'smooth-jazz',
        }),
      })
      expect(usePresetsStore.getState().presets).toEqual([PRESET_FIREPLACE, PRESET_RAIN])
    })

    it('throws an error with the API message and keeps presets unchanged on API error', async () => {
      usePresetsStore.setState({ presets: [PRESET_RAIN] })
      vi.stubGlobal(
        'fetch',
        mockFetch(
          { data: null, error: { code: 'PRESET_LIMIT', message: 'Limite de presets atingido' } },
          403,
        ),
      )

      await expect(usePresetsStore.getState().savePreset('Novo')).rejects.toThrow(
        'Limite de presets atingido',
      )
      expect(usePresetsStore.getState().presets).toEqual([PRESET_RAIN])
    })
  })

  describe('deletePreset', () => {
    it('removes the deleted preset from the list', async () => {
      usePresetsStore.setState({ presets: [PRESET_RAIN, PRESET_FIREPLACE] })
      const fetchMock = mockFetch({ data: null, error: null })
      vi.stubGlobal('fetch', fetchMock)

      await usePresetsStore.getState().deletePreset(PRESET_RAIN.id)

      expect(fetchMock).toHaveBeenCalledWith(`/api/v1/presets/${PRESET_RAIN.id}`, {
        method: 'DELETE',
      })
      expect(usePresetsStore.getState().presets).toEqual([PRESET_FIREPLACE])
    })

    it('throws an error with the API message and keeps presets unchanged on API error', async () => {
      usePresetsStore.setState({ presets: [PRESET_RAIN, PRESET_FIREPLACE] })
      vi.stubGlobal(
        'fetch',
        mockFetch(
          { data: null, error: { code: 'NOT_FOUND', message: 'Preset não encontrado' } },
          404,
        ),
      )

      await expect(usePresetsStore.getState().deletePreset(PRESET_RAIN.id)).rejects.toThrow(
        'Preset não encontrado',
      )
      expect(usePresetsStore.getState().presets).toEqual([PRESET_RAIN, PRESET_FIREPLACE])
    })
  })

  describe('loadPreset', () => {
    it('applies preset sounds to ambientStore and stationId to radioStore', () => {
      useAmbientStore.setState({ volumes: { thunder: 0.9 } })
      useRadioStore.setState({ stationId: FIRST_STATION_ID })

      usePresetsStore.getState().loadPreset(PRESET_FIREPLACE)

      expect(useAmbientStore.getState().volumes).toEqual({ fireplace: 0.8, wind: 0.3 })
      expect('thunder' in useAmbientStore.getState().volumes).toBe(false)
      expect(useRadioStore.getState().stationId).toBe('smooth-jazz')
    })

    it('clears previous ambient sounds when preset has empty sounds', () => {
      useAmbientStore.setState({ volumes: { rain: 0.7 } })
      const silentPreset: FrontendPreset = {
        ...PRESET_RAIN,
        sounds: {},
        radioId: 'classical',
      }

      usePresetsStore.getState().loadPreset(silentPreset)

      expect(useAmbientStore.getState().volumes).toEqual({})
      expect(useRadioStore.getState().stationId).toBe('classical')
    })
  })
})
