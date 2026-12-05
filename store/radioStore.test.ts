import { describe, it, expect, beforeEach } from 'vitest'
import { RADIO_STATIONS } from '@/data/radios'
import { useRadioStore } from './radioStore'

const FIRST_STATION = RADIO_STATIONS[0]
const SECOND_STATION = RADIO_STATIONS[1]
const LAST_STATION = RADIO_STATIONS[RADIO_STATIONS.length - 1]

beforeEach(() => {
  useRadioStore.setState({
    stationId: FIRST_STATION.id,
    isPlaying: false,
    volume: 0.7,
  })
})

describe('radioStore', () => {
  it('starts with first station, isPlaying = false and volume = 0.7', () => {
    const state = useRadioStore.getState()
    expect(state.stationId).toBe(FIRST_STATION.id)
    expect(state.isPlaying).toBe(false)
    expect(state.volume).toBe(0.7)
  })

  it('setStation updates stationId', () => {
    useRadioStore.getState().setStation(SECOND_STATION.id)
    expect(useRadioStore.getState().stationId).toBe(SECOND_STATION.id)
  })

  it('nextStation advances to the next station', () => {
    useRadioStore.getState().nextStation()
    expect(useRadioStore.getState().stationId).toBe(SECOND_STATION.id)
  })

  it('nextStation wraps around from the last station to the first', () => {
    useRadioStore.setState({ stationId: LAST_STATION.id })
    useRadioStore.getState().nextStation()
    expect(useRadioStore.getState().stationId).toBe(FIRST_STATION.id)
  })

  it('prevStation goes back to the previous station', () => {
    useRadioStore.setState({ stationId: SECOND_STATION.id })
    useRadioStore.getState().prevStation()
    expect(useRadioStore.getState().stationId).toBe(FIRST_STATION.id)
  })

  it('prevStation wraps around from the first station to the last', () => {
    useRadioStore.getState().prevStation()
    expect(useRadioStore.getState().stationId).toBe(LAST_STATION.id)
  })

  it('togglePlay flips isPlaying to true', () => {
    useRadioStore.getState().togglePlay()
    expect(useRadioStore.getState().isPlaying).toBe(true)
  })

  it('togglePlay flips isPlaying back to false', () => {
    useRadioStore.setState({ isPlaying: true })
    useRadioStore.getState().togglePlay()
    expect(useRadioStore.getState().isPlaying).toBe(false)
  })

  it('setVolume updates volume', () => {
    useRadioStore.getState().setVolume(0.4)
    expect(useRadioStore.getState().volume).toBe(0.4)
  })
})
