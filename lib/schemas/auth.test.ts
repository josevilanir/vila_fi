import { describe, it, expect } from 'vitest'
import { RegisterSchema, LoginSchema } from './auth'

describe('RegisterSchema', () => {
  it('accepts a valid email, password and name', () => {
    const result = RegisterSchema.safeParse({
      email: 'ana@example.com',
      password: '12345678',
      name: 'Ana',
    })
    expect(result.success).toBe(true)
  })

  it('rejects an invalid email with the message "E-mail inválido"', () => {
    const result = RegisterSchema.safeParse({ email: 'not-an-email', password: '12345678' })
    expect(result.success).toBe(false)
    if (!result.success) {
      const issue = result.error.issues.find((i) => i.path[0] === 'email')
      expect(issue?.message).toBe('E-mail inválido')
    }
  })

  it('rejects a password with fewer than 8 characters with "Mínimo 8 caracteres"', () => {
    const result = RegisterSchema.safeParse({ email: 'ana@example.com', password: '1234567' })
    expect(result.success).toBe(false)
    if (!result.success) {
      const issue = result.error.issues.find((i) => i.path[0] === 'password')
      expect(issue?.message).toBe('Mínimo 8 caracteres')
    }
  })

  it('accepts a password with exactly 8 characters', () => {
    const result = RegisterSchema.safeParse({ email: 'ana@example.com', password: '12345678' })
    expect(result.success).toBe(true)
  })

  it('rejects a name with a single character', () => {
    const result = RegisterSchema.safeParse({
      email: 'ana@example.com',
      password: '12345678',
      name: 'A',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some((i) => i.path[0] === 'name')).toBe(true)
    }
  })

  it('accepts a missing name', () => {
    const result = RegisterSchema.safeParse({ email: 'ana@example.com', password: '12345678' })
    expect(result.success).toBe(true)
  })
})

describe('LoginSchema', () => {
  it('accepts a valid email and a 1-character password', () => {
    const result = LoginSchema.safeParse({ email: 'ana@example.com', password: 'a' })
    expect(result.success).toBe(true)
  })

  it('rejects an invalid email', () => {
    const result = LoginSchema.safeParse({ email: 'not-an-email', password: 'a' })
    expect(result.success).toBe(false)
  })

  it('rejects an empty password', () => {
    const result = LoginSchema.safeParse({ email: 'ana@example.com', password: '' })
    expect(result.success).toBe(false)
  })
})
