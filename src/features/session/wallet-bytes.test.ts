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
