import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  type Asset,
  handle,
  MAX_LAMPORTS,
  MIN_LAMPORTS,
  type Prepared,
  type PreparedSell,
  PriceError,
  TradeError,
} from './handler.ts'

const BUYER = 'BCB7THm5Vt3wcyVLwXAn6GRtwvjmUbUgLiiXFXeXeiAB'
const WIF: Asset = { coinId: 'dogwifcoin', name: 'dogwifhat', solanaMint: undefined, symbol: 'WIF' }
const PREPARED: Prepared = {
  amount: 5_000_000_000n,
  assetUsd: 0.122,
  lastValidBlockHeight: 100n,
  mint: 'Mint111',
  transaction: 'AQID',
}

const SOLD: PreparedSell = { lamports: 5_000_000n, lastValidBlockHeight: 100n, mint: 'Mint111', transaction: 'AQID' }

function setup(
  prepare: () => Promise<Prepared> = async () => PREPARED,
  prepareSell: () => Promise<PreparedSell> = async () => SOLD,
) {
  const calls: unknown[][] = []
  const sells: unknown[][] = []
  const recorded: unknown[] = []
  const deps = {
    prepare: async (...args: unknown[]) => {
      calls.push(args)
      return prepare()
    },
    prepareSell: async (...args: unknown[]) => {
      sells.push(args)
      return prepareSell()
    },
    record: async (value: unknown) => void recorded.push(value),
  }
  const post = (body: unknown) =>
    handle(new Request('https://x.co/buy', { body: JSON.stringify(body), method: 'POST' }), deps)
  return { calls, deps, post, recorded, sells }
}

test('returns the partly signed transaction and records the mirror mint', async () => {
  const { calls, post, recorded } = setup()
  const res = await post({ asset: WIF, buyer: BUYER, lamports: '10000000' })

  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), {
    amount: '5000000000',
    assetUsd: 0.122,
    decimals: 9,
    lastValidBlockHeight: '100',
    mint: 'Mint111',
    transaction: 'AQID',
  })
  assert.deepEqual(calls, [[WIF, BUYER, 10_000_000n]])
  assert.deepEqual(recorded, [{ asset: WIF, mint: 'Mint111' }])
})

test('rejects bad buyers, assets and amounts before doing any work', async () => {
  const { calls, deps, post } = setup()
  const bodies = [
    null,
    { asset: WIF, buyer: 'nope', lamports: '10000000' },
    { asset: { name: 'x', symbol: 'X' }, buyer: BUYER, lamports: '10000000' },
    { asset: WIF, buyer: BUYER, lamports: String(MIN_LAMPORTS - 1n) },
    { asset: WIF, buyer: BUYER, lamports: String(MAX_LAMPORTS + 1n) },
    { asset: WIF, buyer: BUYER, lamports: '1.5' },
  ]
  for (const body of bodies) assert.equal((await post(body)).status, 400, JSON.stringify(body))
  assert.equal((await handle(new Request('https://x.co/buy'), deps)).status, 405)
  assert.equal(calls.length, 0)
})

test('explains a missing price and hides other failures', async () => {
  const noPrice = setup(async () => {
    throw new PriceError('no price for dogwifcoin')
  })
  const res = await noPrice.post({ asset: WIF, buyer: BUYER, lamports: '10000000' })
  assert.equal(res.status, 422)
  assert.deepEqual(await res.json(), { error: 'no price for dogwifcoin' })

  const broken = setup(async () => {
    throw new Error('rpc down with secret details')
  })
  const failed = await broken.post({ asset: WIF, buyer: BUYER, lamports: '10000000' })
  assert.equal(failed.status, 502)
  assert.deepEqual(await failed.json(), { error: 'could not prepare the purchase' })
  assert.equal(broken.recorded.length, 0)
})

test('a sell burns a token amount and answers with the SOL payout', async () => {
  const { post, sells } = setup()
  const response = await post({ amount: '2500000000', asset: WIF, buyer: BUYER, side: 'sell' })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    lamports: '5000000',
    lastValidBlockHeight: '100',
    mint: 'Mint111',
    transaction: 'AQID',
  })
  assert.deepEqual(sells, [[WIF, BUYER, 2_500_000_000n]])
})

test('refuses sell amounts that are not a positive whole number of base units', async () => {
  const { post, sells } = setup()
  for (const amount of ['0', '-5', '1.5', 'abc', '1'.repeat(21), 5]) {
    assert.equal((await post({ amount, asset: WIF, buyer: BUYER, side: 'sell' })).status, 400, String(amount))
  }
  assert.equal((await post({ amount: '5', asset: WIF, buyer: BUYER, side: 'swap' })).status, 400)
  assert.equal(sells.length, 0)
})

test('a sell the rules refuse says why, in words a person can read', async () => {
  const { post } = setup(undefined, async () => {
    throw new TradeError('You hold less than that.')
  })
  const response = await post({ amount: '5', asset: WIF, buyer: BUYER, side: 'sell' })
  assert.equal(response.status, 422)
  assert.deepEqual(await response.json(), { error: 'You hold less than that.' })
})
