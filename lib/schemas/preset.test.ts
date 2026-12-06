import { describe, it, expect } from 'vitest'
import { CreatePresetSchema, UpdatePresetSchema } from './preset'

const MAX_NAME_LENGTH = 50

const VALID_PRESET = {
  name: 'Focus',
  sounds: { rain: 0.5, wind: 0.8 },
  radioId: 'lofi-girl',
}

describe('CreatePresetSchema', () => {
  it('accepts a valid preset payload', () => {
    const result = CreatePresetSchema.safeParse(VALID_PRESET)

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data).toEqual(VALID_PRESET)
    }
  })

  it('accepts a name with minimum length of 1 character', () => {
    const result = CreatePresetSchema.safeParse({ ...VALID_PRESET, name: 'a' })

    expect(result.success).toBe(true)
  })

  it('accepts a name with maximum length of 50 characters', () => {
    const result = CreatePresetSchema.safeParse({
      ...VALID_PRESET,
      name: 'a'.repeat(MAX_NAME_LENGTH),
    })

    expect(result.success).toBe(true)
  })

  it('rejects an empty name', () => {
    const result = CreatePresetSchema.safeParse({ ...VALID_PRESET, name: '' })

    expect(result.success).toBe(false)
  })

  it('rejects a name longer than 50 characters', () => {
    const result = CreatePresetSchema.safeParse({
      ...VALID_PRESET,
      name: 'a'.repeat(MAX_NAME_LENGTH + 1),
    })

    expect(result.success).toBe(false)
  })

  it('rejects a missing name', () => {
    const result = CreatePresetSchema.safeParse({
      sounds: VALID_PRESET.sounds,
      radioId: VALID_PRESET.radioId,
    })

    expect(result.success).toBe(false)
  })

  it('rejects a non-string name', () => {
    const result = CreatePresetSchema.safeParse({ ...VALID_PRESET, name: 123 })

    expect(result.success).toBe(false)
  })

  it('accepts an empty sounds record', () => {
    const result = CreatePresetSchema.safeParse({ ...VALID_PRESET, sounds: {} })

    expect(result.success).toBe(true)
  })

  it('accepts boundary sound volumes of 0 and 1', () => {
    const result = CreatePresetSchema.safeParse({
      ...VALID_PRESET,
      sounds: { rain: 0, fireplace: 1 },
    })

    expect(result.success).toBe(true)
  })

  it('rejects a sound volume below 0', () => {
    const result = CreatePresetSchema.safeParse({
      ...VALID_PRESET,
      sounds: { rain: -0.01 },
    })

    expect(result.success).toBe(false)
  })

  it('rejects a sound volume above 1', () => {
    const result = CreatePresetSchema.safeParse({
      ...VALID_PRESET,
      sounds: { rain: 1.01 },
    })

    expect(result.success).toBe(false)
  })

  it('rejects a non-number sound volume', () => {
    const result = CreatePresetSchema.safeParse({
      ...VALID_PRESET,
      sounds: { rain: '0.5' },
    })

    expect(result.success).toBe(false)
  })

  it('rejects a non-finite sound volume', () => {
    const result = CreatePresetSchema.safeParse({
      ...VALID_PRESET,
      sounds: { rain: Number.NaN },
    })

    expect(result.success).toBe(false)
  })

  it('rejects a missing sounds record', () => {
    const result = CreatePresetSchema.safeParse({
      name: VALID_PRESET.name,
      radioId: VALID_PRESET.radioId,
    })

    expect(result.success).toBe(false)
  })

  it('rejects an empty radioId', () => {
    const result = CreatePresetSchema.safeParse({ ...VALID_PRESET, radioId: '' })

    expect(result.success).toBe(false)
  })

  it('rejects a missing radioId', () => {
    const result = CreatePresetSchema.safeParse({
      name: VALID_PRESET.name,
      sounds: VALID_PRESET.sounds,
    })

    expect(result.success).toBe(false)
  })

  it('rejects a non-string radioId', () => {
    const result = CreatePresetSchema.safeParse({ ...VALID_PRESET, radioId: 42 })

    expect(result.success).toBe(false)
  })
})

describe('UpdatePresetSchema', () => {
  it('accepts an empty object', () => {
    const result = UpdatePresetSchema.safeParse({})

    expect(result.success).toBe(true)
  })

  it('accepts a partial object with only name', () => {
    const result = UpdatePresetSchema.safeParse({ name: 'Evening' })

    expect(result.success).toBe(true)
  })

  it('accepts a partial object with only sounds', () => {
    const result = UpdatePresetSchema.safeParse({ sounds: { rain: 0.4 } })

    expect(result.success).toBe(true)
  })

  it('accepts a partial object with only radioId', () => {
    const result = UpdatePresetSchema.safeParse({ radioId: 'smooth-jazz' })

    expect(result.success).toBe(true)
  })

  it('accepts a full valid preset payload', () => {
    const result = UpdatePresetSchema.safeParse(VALID_PRESET)

    expect(result.success).toBe(true)
  })

  it('rejects an empty name when provided', () => {
    const result = UpdatePresetSchema.safeParse({ name: '' })

    expect(result.success).toBe(false)
  })

  it('rejects a name longer than 50 characters when provided', () => {
    const result = UpdatePresetSchema.safeParse({
      name: 'a'.repeat(MAX_NAME_LENGTH + 1),
    })

    expect(result.success).toBe(false)
  })

  it('rejects a sound volume below 0 when provided', () => {
    const result = UpdatePresetSchema.safeParse({ sounds: { rain: -0.1 } })

    expect(result.success).toBe(false)
  })

  it('rejects a sound volume above 1 when provided', () => {
    const result = UpdatePresetSchema.safeParse({ sounds: { rain: 1.5 } })

    expect(result.success).toBe(false)
  })

  it('rejects an empty radioId when provided', () => {
    const result = UpdatePresetSchema.safeParse({ radioId: '' })

    expect(result.success).toBe(false)
  })
})
