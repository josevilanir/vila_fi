import { describe, it, expect } from 'vitest'
import { PresignSchema, ConfirmSchema } from './upload'

const IMAGE_LIMIT = 10 * 1024 * 1024
const VIDEO_LIMIT = 50 * 1024 * 1024

const presign = (overrides: Record<string, unknown> = {}) => ({
  fileName: 'foto.jpg',
  contentType: 'image/jpeg',
  fileSize: 1024,
  ...overrides,
})

describe('PresignSchema', () => {
  it('accepts a valid image payload', () => {
    expect(PresignSchema.safeParse(presign()).success).toBe(true)
  })

  it('accepts an image of exactly 10 MB', () => {
    const result = PresignSchema.safeParse(presign({ fileSize: IMAGE_LIMIT }))
    expect(result.success).toBe(true)
  })

  it('rejects an image one byte above 10 MB', () => {
    const result = PresignSchema.safeParse(presign({ fileSize: IMAGE_LIMIT + 1 }))
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('Arquivo excede o tamanho máximo permitido')
    }
  })

  it('accepts a video of exactly 50 MB', () => {
    const result = PresignSchema.safeParse(
      presign({ fileName: 'clipe.mp4', contentType: 'video/mp4', fileSize: VIDEO_LIMIT }),
    )
    expect(result.success).toBe(true)
  })

  it('rejects a video one byte above 50 MB', () => {
    const result = PresignSchema.safeParse(
      presign({ fileName: 'clipe.mp4', contentType: 'video/mp4', fileSize: VIDEO_LIMIT + 1 }),
    )
    expect(result.success).toBe(false)
  })

  it('allows a video larger than the image limit', () => {
    const result = PresignSchema.safeParse(
      presign({ fileName: 'clipe.mp4', contentType: 'video/mp4', fileSize: IMAGE_LIMIT + 1 }),
    )
    expect(result.success).toBe(true)
  })

  it('rejects a contentType outside the allowed list', () => {
    const result = PresignSchema.safeParse(presign({ contentType: 'application/pdf' }))
    expect(result.success).toBe(false)
  })

  it('rejects a fileSize of zero', () => {
    expect(PresignSchema.safeParse(presign({ fileSize: 0 })).success).toBe(false)
  })

  it('rejects a fractional fileSize', () => {
    expect(PresignSchema.safeParse(presign({ fileSize: 1024.5 })).success).toBe(false)
  })

  it('rejects an empty fileName', () => {
    expect(PresignSchema.safeParse(presign({ fileName: '' })).success).toBe(false)
  })

  it('rejects a fileName longer than 200 characters', () => {
    expect(PresignSchema.safeParse(presign({ fileName: 'a'.repeat(201) })).success).toBe(false)
  })
})

describe('ConfirmSchema', () => {
  it('accepts a valid URL', () => {
    const result = ConfirmSchema.safeParse({ publicUrl: 'https://cdn.example.com/foto.jpg' })
    expect(result.success).toBe(true)
  })

  it('rejects an invalid URL', () => {
    expect(ConfirmSchema.safeParse({ publicUrl: 'não é uma url' }).success).toBe(false)
  })

  it('rejects a missing publicUrl', () => {
    expect(ConfirmSchema.safeParse({}).success).toBe(false)
  })
})
