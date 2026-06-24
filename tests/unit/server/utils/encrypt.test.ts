import { describe, it, expect } from 'vitest'
import { encryptCredentials, decryptCredentials } from '../../../../server/utils/encrypt'

describe('encryptCredentials', () => {
  it('round-trips arbitrary text', () => {
    const plaintext = 'sk-ant-oat01-abc123-very-secret-string'
    const ciphertext = encryptCredentials(plaintext, 'a'.repeat(32))
    expect(ciphertext).not.toContain(plaintext)
    expect(decryptCredentials(ciphertext, 'a'.repeat(32))).toBe(plaintext)
  })

  it('produces different ciphertext each call (random IV + salt)', () => {
    const key = 'b'.repeat(32)
    const a = encryptCredentials('same plaintext', key)
    const b2 = encryptCredentials('same plaintext', key)
    expect(a).not.toBe(b2)
  })

  it('throws on tampered ciphertext', () => {
    const key = 'c'.repeat(32)
    const ct = encryptCredentials('hello', key)
    const tampered = ct.slice(0, -2) + 'AA'
    expect(() => decryptCredentials(tampered, key)).toThrow()
  })

  it('throws on wrong key', () => {
    const ct = encryptCredentials('hello', 'd'.repeat(32))
    expect(() => decryptCredentials(ct, 'e'.repeat(32))).toThrow()
  })
})
