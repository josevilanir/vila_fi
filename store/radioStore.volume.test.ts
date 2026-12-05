import { describe, it, expect, beforeEach } from 'vitest'
import { useRadioStore } from './radioStore'

beforeEach(() => {
  useRadioStore.setState({ volume: 0.7 })
})

describe('radioStore.setVolume', () => {
  it('keeps a value inside [0, 1]', () => {
    useRadioStore.getState().setVolume(0.4)
    expect(useRadioStore.getState().volume).toBe(0.4)
  })

  it('clamps values above 1 to 1', () => {
    useRadioStore.getState().setVolume(1.5)
    expect(useRadioStore.getState().volume).toBe(1)
  })

  it('clamps negative values to 0', () => {
    useRadioStore.getState().setVolume(-0.2)
    expect(useRadioStore.getState().volume).toBe(0)
  })

  it('ignores NaN and keeps the previous volume', () => {
    useRadioStore.getState().setVolume(NaN)
    expect(useRadioStore.getState().volume).toBe(0.7)
  })

  it('ignores infinite values and keeps the previous volume', () => {
    useRadioStore.getState().setVolume(Infinity)
    useRadioStore.getState().setVolume(-Infinity)
    expect(useRadioStore.getState().volume).toBe(0.7)
  })
})
