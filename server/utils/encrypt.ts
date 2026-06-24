import { createCipheriv, createDecipheriv, pbkdf2Sync, randomBytes } from 'node:crypto'

const ALGO = 'aes-256-gcm'
const KEY_LEN = 32
const IV_LEN = 12
const SALT_LEN = 16
const ITERATIONS = 100_000

function deriveKey(passphrase: string, salt: Buffer): Buffer {
  return pbkdf2Sync(passphrase, salt, ITERATIONS, KEY_LEN, 'sha256')
}

export function encryptCredentials(plaintext: string, passphrase: string): string {
  if (!passphrase || passphrase.length < 32) {
    throw new Error('encryption passphrase must be at least 32 characters')
  }
  const salt = randomBytes(SALT_LEN)
  const iv = randomBytes(IV_LEN)
  const key = deriveKey(passphrase, salt)
  const cipher = createCipheriv(ALGO, key, iv)
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return [
    iv.toString('base64'),
    salt.toString('base64'),
    ciphertext.toString('base64'),
    tag.toString('base64')
  ].join(':')
}

export function decryptCredentials(payload: string, passphrase: string): string {
  if (!passphrase || passphrase.length < 32) {
    throw new Error('encryption passphrase must be at least 32 characters')
  }
  const parts = payload.split(':')
  if (parts.length !== 4) throw new Error('malformed encrypted payload')
  const [ivB64, saltB64, ctB64, tagB64] = parts as [string, string, string, string]
  const iv = Buffer.from(ivB64, 'base64')
  const salt = Buffer.from(saltB64, 'base64')
  const ciphertext = Buffer.from(ctB64, 'base64')
  const tag = Buffer.from(tagB64, 'base64')
  const key = deriveKey(passphrase, salt)
  const decipher = createDecipheriv(ALGO, key, iv)
  decipher.setAuthTag(tag)
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()])
  return plaintext.toString('utf8')
}
