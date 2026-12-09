import assert from 'node:assert/strict'
import { test } from 'node:test'

import { readToken, sessionKey, signToken } from '../_shared/token.ts'
import { handle, MAX_SPOTS, type SpotRow } from './handler.ts'

const WALLET = '4aQqdp7ZFv3TaCaFRMgYTtDfakWQT3SA42UmveVFQuBn'
const NOW = Date.parse('2026-12-09T12:00:00Z')
const spot = (at = NOW - 60_000) => ({
  at: new Date(at).toISOString(),
  coin_id: 'dogwifcoin',
  image: null,
  kind: 'ticker',
  name: 'dogwifhat',
  query: 'WIF',
  solana_mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
  symbol: 'WIF',
})

async function setup() {
  const key = await sessionKey('secret')
  const inserted: SpotRow[] = []
  const deps = { insert: async (rows: SpotRow[]) => void inserted.push(...rows), key, now: () => NOW }
  const post = (body: unknown) =>
    handle(new Request('https://x.co/spot', { body: JSON.stringify(body), method: 'POST' }), deps)
  const { token } = await signToken(WALLET, NOW - 1000, key)
  return { inserted, key, post, token }
}

test('posts spots as the verified wallet, at their original time, and renews the session', async () => {
  const { inserted, key, post, token } = await setup()
  const response = await post({ spots: [spot()], token })
  assert.equal(response.status, 200)
  const body = await response.json()
  assert.equal(body.inserted, 1)
  assert.equal(await readToken(body.token, NOW, key), WALLET)
  const { at, ...fields } = spot()
  assert.deepEqual(inserted[0], { ...fields, created_at: at, verified: true, wallet: WALLET })
})

test('ignores any wallet the client claims', async () => {
  const { inserted, post, token } = await setup()
  await post({ spots: [{ ...spot(), wallet: '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin' }], token })
  assert.equal(inserted[0].wallet, WALLET)
})

test('refuses without a valid session', async () => {
  const { inserted, post } = await setup()
  assert.equal((await post({ spots: [spot()], token: 'forged.token' })).status, 401)
  assert.equal((await post({ spots: [spot()] })).status, 401)
  assert.equal(inserted.length, 0)
})

test('drops spots older than a day or from the future, keeps the rest', async () => {
  const { inserted, post, token } = await setup()
  const body = await (
    await post({ spots: [spot(NOW - 25 * 3_600_000), spot(NOW + 10 * 60_000), spot()], token })
  ).json()
  assert.equal(body.inserted, 1)
  assert.equal(inserted.length, 1)
})

test('drops spots that break the feed rules', async () => {
  const { inserted, post, token } = await setup()
  await post({
    spots: [
      { ...spot(), kind: 'meme' },
      { ...spot(), symbol: '' },
      { ...spot(), image: 'https://evil.example/x.png' },
      { ...spot(), coin_id: 'Bad Id!' },
    ],
    token,
  })
  assert.equal(inserted.length, 0)
})

test(`takes at most ${MAX_SPOTS} spots per call`, async () => {
  const { post, token } = await setup()
  assert.equal((await post({ spots: Array(MAX_SPOTS + 1).fill(spot()), token })).status, 400)
})
