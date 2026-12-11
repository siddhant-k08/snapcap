import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  MAX_STAKE,
  MIN_STAKE,
  decodePool,
  nextRewardHours,
  poolTokensFor,
  poolValue,
  reward,
  stakeProblem,
} from './rules.ts'
import { RESERVE } from '../buy/build.ts'

const pool = { lastUpdateEpoch: 1231n, supply: 1_000_000_000_000n, total: 1_025_000_000_000n }

test('a stake needs a holding, limits in SOL value, and a treasury that stays above its reserve', () => {
  const ok = { amount: 10n, held: 10n, lamports: 10_000_000n, treasury: 4_000_000_000n }
  assert.equal(stakeProblem(ok), undefined)
  assert.equal(stakeProblem({ ...ok, held: 0n }), 'not held')
  assert.equal(stakeProblem({ ...ok, amount: 11n }), 'more than held')
  assert.equal(stakeProblem({ ...ok, lamports: MAX_STAKE + 1n }), 'too large')
  assert.equal(stakeProblem({ ...ok, lamports: MIN_STAKE - 1n }), 'too small')
  assert.equal(stakeProblem({ ...ok, treasury: RESERVE + 10_000_000n - 1n }), 'treasury low')
  assert.equal(stakeProblem({ ...ok, treasury: RESERVE + 10_000_000n }), undefined)
})

test('the pool price turns SOL into pool tokens and back, rounding down', () => {
  assert.equal(poolTokensFor(10_250_000n, pool), 10_000_000n)
  assert.equal(poolValue(10_000_000n, pool), 10_250_000n)
  assert.equal(poolTokensFor(10n, { ...pool, supply: 0n, total: 0n }), 10n)
})

test('the stake pool account gives up its totals and last update epoch', () => {
  const data = new Uint8Array(611)
  const view = new DataView(data.buffer)
  view.setBigUint64(258, pool.total, true)
  view.setBigUint64(266, pool.supply, true)
  view.setBigUint64(274, pool.lastUpdateEpoch, true)
  assert.deepEqual(decodePool(data), pool)
})

test('the reward is the pool gain, paid in the token at the live price', () => {
  const position = { poolTokens: 10_000_000n, staked: 10_240_000n }
  assert.deepEqual(reward({ ...position, pool, prices: { assetUsd: 2, solUsd: 100 } }), {
    lamports: 10_000n,
    tokens: 500_000n,
  })
})

test('without a price, or when the token amount rounds to nothing, the reward is paid in SOL', () => {
  const position = { poolTokens: 10_000_000n, staked: 10_240_000n }
  assert.deepEqual(reward({ ...position, pool }), { lamports: 10_000n, tokens: 0n })
  assert.deepEqual(reward({ ...position, pool, prices: { assetUsd: 0, solUsd: 100 } }), {
    lamports: 10_000n,
    tokens: 0n,
  })
  assert.deepEqual(reward({ ...position, pool, prices: { assetUsd: 1e12, solUsd: 100 } }), {
    lamports: 10_000n,
    tokens: 0n,
  })
})

test('rounding never makes the reward negative', () => {
  assert.deepEqual(reward({ pool, poolTokens: 10_000_000n, staked: 10_250_001n }), { lamports: 0n, tokens: 0n })
})

test('the next reward lands at the end of the epoch, in whole hours', () => {
  assert.equal(nextRewardHours({ slotIndex: 0, slotSeconds: 0.24, slotsInEpoch: 432_000 }), 29)
  assert.equal(nextRewardHours({ slotIndex: 431_999, slotSeconds: 0.24, slotsInEpoch: 432_000 }), 1)
})
