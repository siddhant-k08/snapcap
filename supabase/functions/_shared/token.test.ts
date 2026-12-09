import assert from 'node:assert/strict'
import { test } from 'node:test'

import { readToken, sessionKey, signToken, TOKEN_TTL_MS } from './token.ts'

const WALLET = '4aQqdp7ZFv3TaCaFRMgYTtDfakWQT3SA42UmveVFQuBn'
const NOW = Date.parse('2026-12-09T12:00:00Z')

test('a signed token reads back as its wallet until it expires', async () => {
  const key = await sessionKey('secret')
  const { expiresAt, token } = await signToken(WALLET, NOW, key)
  assert.equal(expiresAt, NOW + TOKEN_TTL_MS)
  assert.equal(await readToken(token, NOW + 1000, key), WALLET)
  assert.equal(await readToken(token, expiresAt + 1, key), undefined)
})

test('rejects a token signed with another key', async () => {
  const { token } = await signToken(WALLET, NOW, await sessionKey('other'))
  assert.equal(await readToken(token, NOW, await sessionKey('secret')), undefined)
})

test('rejects a token whose wallet was swapped', async () => {
  const key = await sessionKey('secret')
  const { token } = await signToken(WALLET, NOW, key)
  const [, signature] = token.split('.')
  const forged = btoa(JSON.stringify({ exp: NOW + 1e9, sub: '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin' }))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
  assert.equal(await readToken(`${forged}.${signature}`, NOW, key), undefined)
})

test('rejects junk without throwing', async () => {
  const key = await sessionKey('secret')
  for (const junk of ['', 'a.b', 'nodot', 'x.y.z', '!!!.???']) assert.equal(await readToken(junk, NOW, key), undefined)
})
