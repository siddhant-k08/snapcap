import assert from 'node:assert/strict'
import { test } from 'node:test'

import { BUY_OPTIONS, estimate, formatTokenAmount } from './estimate.ts'

test('matches the buy function: tokens = SOL value / asset price', () => {
  // 0.01 SOL at $116 is $1.16, which buys 9.914 WIF at $0.117.
  const result = estimate({ assetUsd: 0.117, lamports: 10_000_000n, solUsd: 116 })
  assert.ok(result)
  assert.ok(Math.abs(result.amount - 9.9145) < 0.001)
  assert.ok(Math.abs(result.usd - 1.16) < 1e-9)
})

test('gives nothing without both prices', () => {
  assert.equal(estimate({ assetUsd: undefined, lamports: 10_000_000n, solUsd: 116 }), undefined)
  assert.equal(estimate({ assetUsd: 0.1, lamports: 10_000_000n, solUsd: null }), undefined)
  assert.equal(estimate({ assetUsd: 0, lamports: 10_000_000n, solUsd: 116 }), undefined)
})

test('offers amounts inside the buy function limits, smallest first', () => {
  assert.deepEqual(BUY_OPTIONS, [5_000_000n, 10_000_000n, 25_000_000n, 50_000_000n])
  assert.ok(BUY_OPTIONS.every((l) => l >= 1_000_000n && l <= 50_000_000n))
})

test('formats amounts to four significant digits without scientific notation', () => {
  assert.equal(formatTokenAmount(9.9145), '9.915')
  assert.equal(formatTokenAmount(54_123.7), '54,120')
  assert.equal(formatTokenAmount(0.000123456), '0.0001235')
  assert.equal(formatTokenAmount(2_500_000), '2,500,000')
})
