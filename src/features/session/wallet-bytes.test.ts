import assert from 'node:assert/strict'
import { test } from 'node:test'

import { walletBytes } from './wallet-bytes.ts'

const encode = (text: string) => new TextEncoder().encode(text)

test('undoes wallet-ui encoding a base64 signature as text', () => {
  const signature = Uint8Array.from({ length: 64 }, (_, i) => i * 3)
  const asText = encode(btoa(String.fromCharCode(...signature)))
  assert.equal(asText.length, 88)
  assert.deepEqual(walletBytes(asText), signature)
})

test('leaves real bytes alone', () => {
  const signature = Uint8Array.from({ length: 64 }, (_, i) => 255 - i)
  assert.deepEqual(walletBytes(signature), signature)
  const message = encode('snapcap wants you to sign in with your Solana account:\nabc')
  assert.deepEqual(walletBytes(message), message)
})

test('decodes a base64 signed message too', () => {
  const message = 'snapcap wants you to sign in with your Solana account:\nabc'
  assert.deepEqual(walletBytes(encode(btoa(message))), encode(message))
})

test('decodes base64url without padding, as the MWA sign-in fallback returns it', () => {
  // A message whose base64 has + and / and needs padding, so the url-safe form differs.
  const message = 'snapcap wants you to sign in?\n>>> ~~~'
  const standard = btoa(message)
  const urlSafe = standard.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  assert.notEqual(urlSafe, standard)
  assert.deepEqual(walletBytes(encode(urlSafe)), encode(message))
})

test('decodes an unpadded base64url signature to its 64 bytes', () => {
  const signature = Uint8Array.from({ length: 64 }, (_, i) => (i * 37 + 251) % 256)
  const urlSafe = btoa(String.fromCharCode(...signature))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
  assert.equal(urlSafe.length, 86)
  assert.deepEqual(walletBytes(encode(urlSafe)), signature)
})
