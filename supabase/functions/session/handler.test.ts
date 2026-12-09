import assert from 'node:assert/strict'
import { test } from 'node:test'

import { readToken, sessionKey, signToken } from '../_shared/token.ts'
import { type Deps, handle, type Issued } from './handler.ts'

const WALLET = '4aQqdp7ZFv3TaCaFRMgYTtDfakWQT3SA42UmveVFQuBn'
const NOW = Date.parse('2026-12-09T12:00:00Z')
const SIGNATURE = Array(64).fill(1)
const MESSAGE = [1, 2, 3]

async function setup(verified = true) {
  const stored = new Map<string, Issued>()
  const key = await sessionKey('secret')
  const deps: Deps = {
    key,
    nonce: () => 'nonce123456789ab',
    nonces: {
      put: async (issued) => void stored.set(issued.nonce, issued),
      take: async (nonce) => {
        const issued = stored.get(nonce)
        stored.delete(nonce)
        return issued && Date.parse(issued.expirationTime) > NOW ? issued : undefined
      },
    },
    now: () => NOW,
    verify: () => verified,
  }
  const post = (body: unknown) =>
    handle(new Request('https://x.co/session', { body: JSON.stringify(body), method: 'POST' }), deps)
  return { key, post, stored }
}

test('issues a full sign-in payload pinned to devnet, valid for five minutes', async () => {
  const { post, stored } = await setup()
  const issued = await (await post({ action: 'nonce' })).json()
  assert.equal(issued.chainId, 'solana:devnet')
  assert.equal(issued.domain, 'siddhant-k08.github.io')
  assert.equal(issued.uri, 'https://siddhant-k08.github.io/snapcap/')
  assert.equal(issued.nonce, 'nonce123456789ab')
  assert.equal(Date.parse(issued.expirationTime) - Date.parse(issued.issuedAt), 5 * 60_000)
  assert.ok(stored.has(issued.nonce))
})

test('a valid signature gets a session token for that wallet', async () => {
  const { key, post } = await setup()
  const { nonce } = await (await post({ action: 'nonce' })).json()
  const response = await post({
    action: 'verify',
    address: WALLET,
    nonce,
    signature: SIGNATURE,
    signedMessage: MESSAGE,
  })
  assert.equal(response.status, 200)
  const { token } = await response.json()
  assert.equal(await readToken(token, NOW, key), WALLET)
})

test('a nonce works once', async () => {
  const { post } = await setup()
  const { nonce } = await (await post({ action: 'nonce' })).json()
  const body = { action: 'verify', address: WALLET, nonce, signature: SIGNATURE, signedMessage: MESSAGE }
  assert.equal((await post(body)).status, 200)
  assert.equal((await post(body)).status, 401)
})

test('a bad signature gets nothing', async () => {
  const { post } = await setup(false)
  const { nonce } = await (await post({ action: 'nonce' })).json()
  const response = await post({
    action: 'verify',
    address: WALLET,
    nonce,
    signature: SIGNATURE,
    signedMessage: MESSAGE,
  })
  assert.equal(response.status, 401)
})

test('rejects malformed input before checking anything', async () => {
  const { post } = await setup()
  const { nonce } = await (await post({ action: 'nonce' })).json()
  const base = { action: 'verify', address: WALLET, nonce, signature: SIGNATURE, signedMessage: MESSAGE }
  assert.equal((await post({ ...base, address: 'nope' })).status, 400)
  assert.equal((await post({ ...base, signature: [1, 2] })).status, 400)
  assert.equal((await post({ ...base, signedMessage: 'text' })).status, 400)
  assert.equal((await post({ action: 'dance' })).status, 400)
})

test('renews a live token and refuses a dead one', async () => {
  const { key, post } = await setup()
  const live = await signToken(WALLET, NOW - 1000, key)
  const renewed = await post({ action: 'renew', token: live.token })
  assert.equal(renewed.status, 200)
  assert.ok((await renewed.json()).expiresAt > live.expiresAt)

  const dead = await signToken(WALLET, NOW - 31 * 86_400_000, key)
  assert.equal((await post({ action: 'renew', token: dead.token })).status, 401)
})
