import assert from 'node:assert/strict'
import { test } from 'node:test'

import { DAILY_LIMIT, handle } from './handler.ts'

const ADDRESS = 'BCB7THm5Vt3wcyVLwXAn6GRtwvjmUbUgLiiXFXeXeiAB'

function setup({ claimedToday = 0, fail = false } = {}) {
  const claims = new Set<string>()
  const sent: string[] = []
  const deps = {
    claim: async (address: string) => (claims.has(address) ? false : !!claims.add(address)),
    claimedToday: async () => claimedToday,
    release: async (address: string) => void claims.delete(address),
    send: async (address: string) => {
      if (fail) throw new Error('treasury empty')
      sent.push(address)
      return 'sig'
    },
  }
  const post = (body: unknown) =>
    handle(new Request('https://x.co/faucet', { body: JSON.stringify(body), method: 'POST' }), deps)
  return { claims, deps, post, sent }
}

test('funds a new wallet once', async () => {
  const { post, sent } = setup()
  const first = await post({ address: ADDRESS })

  assert.equal(first.status, 200)
  assert.deepEqual(await first.json(), { signature: 'sig' })
  assert.equal((await post({ address: ADDRESS })).status, 409)
  assert.deepEqual(sent, [ADDRESS])
})

test('rejects bad input without claiming or sending', async () => {
  const { claims, deps, post, sent } = setup()
  for (const body of [{}, { address: 'nope' }, { address: 42 }, null]) {
    assert.equal((await post(body)).status, 400, JSON.stringify(body))
  }
  assert.equal((await handle(new Request('https://x.co/faucet'), deps)).status, 405)
  assert.equal(claims.size + sent.length, 0)
})

test('stops at the daily limit', async () => {
  const { post, sent } = setup({ claimedToday: DAILY_LIMIT })
  assert.equal((await post({ address: ADDRESS })).status, 429)
  assert.equal(sent.length, 0)
})

test('releases the claim when sending fails, so the wallet can retry', async () => {
  const { claims, post } = setup({ fail: true })
  assert.equal((await post({ address: ADDRESS })).status, 502)
  assert.equal(claims.size, 0)
})
