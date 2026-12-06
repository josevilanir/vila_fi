import { describe, it, expect, beforeEach } from 'vitest'
import { useSceneStore } from './sceneStore'

beforeEach(() => {
  useSceneStore.setState({ currentScene: 'town' })
})

describe('sceneStore', () => {
  it('starts on the town scene', () => {
    expect(useSceneStore.getState().currentScene).toBe('town')
  })

  it('setScene switches to the fireplace scene', () => {
    useSceneStore.getState().setScene('fireplace')
    expect(useSceneStore.getState().currentScene).toBe('fireplace')
  })

  it('setScene switches back to the town scene', () => {
    useSceneStore.setState({ currentScene: 'fireplace' })
    useSceneStore.getState().setScene('town')
    expect(useSceneStore.getState().currentScene).toBe('town')
  })
})
