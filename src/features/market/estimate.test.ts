import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  BUY_OPTIONS,
  estimate,
  estimateSale,
  formatTokenAmount,
  holdingFor,
  parseSolAmount,
  parseTokenAmount,
  sellUnits,
} from './estimate.ts'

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

test('reads a typed SOL amount into lamports', () => {
  assert.deepEqual(parseSolAmount('0.02'), { lamports: 20_000_000n })
  assert.deepEqual(parseSolAmount('0.001'), { lamports: 1_000_000n })
  assert.deepEqual(parseSolAmount(' .035 '), { lamports: 35_000_000n })
  // Commas from a European keyboard are decimal points.
  assert.deepEqual(parseSolAmount('0,04'), { lamports: 40_000_000n })
})

test('explains amounts it cannot buy', () => {
  assert.deepEqual(parseSolAmount(''), { error: 'Enter an amount in SOL.' })
  assert.deepEqual(parseSolAmount('abc'), { error: 'Enter an amount in SOL.' })
  assert.deepEqual(parseSolAmount('0.0005'), { error: 'The smallest buy is 0.001 SOL.' })
  assert.deepEqual(parseSolAmount('0.06'), { error: 'The largest buy is 0.05 SOL.' })
  assert.deepEqual(parseSolAmount('0.0123456789'), { error: 'Use at most 9 decimal places.' })
})

test('sells a share of a holding in exact base units; 100% is everything, never more', () => {
  assert.equal(sellUnits(2_523_456_832n, 100), 2_523_456_832n)
  assert.equal(sellUnits(2_523_456_832n, 50), 1_261_728_416n)
  assert.equal(sellUnits(2_523_456_833n, 25), 630_864_208n)
})

test('reads a typed token amount, refusing more than is held', () => {
  assert.deepEqual(parseTokenAmount('1.5', 2_000_000_000n), { units: 1_500_000_000n })
  assert.deepEqual(parseTokenAmount('0,25', 2_000_000_000n), { units: 250_000_000n })
  assert.deepEqual(parseTokenAmount('3', 2_000_000_000n), { error: 'You only hold 2.' })
  assert.deepEqual(parseTokenAmount('', 2_000_000_000n), { error: 'Enter an amount to sell.' })
  assert.deepEqual(parseTokenAmount('0', 2_000_000_000n), { error: 'Enter an amount to sell.' })
  assert.deepEqual(parseTokenAmount('1.0000000001', 2_000_000_000n), { error: 'Use at most 9 decimal places.' })
})

test('estimates a sale in SOL and dollars from the same live prices', () => {
  const sale = estimateSale({ assetUsd: 0.116, solUsd: 59, units: 1_000_000_000n })
  assert.ok(sale)
  assert.ok(Math.abs(sale.sol - 0.116 / 59) < 1e-12)
  assert.ok(Math.abs(sale.usd - 0.116) < 1e-12)
  assert.equal(estimateSale({ assetUsd: undefined, solUsd: 59, units: 1n }), undefined)
})

test('finds the holding for a token by its CoinGecko id or Solana mint', () => {
  const wif = {
    amount: 2,
    coin_id: 'dogwifcoin',
    mint: 'M1',
    name: 'dogwifhat',
    solana_mint: null,
    symbol: 'WIF',
    units: '2000000000',
  }
  const job = {
    amount: 4,
    coin_id: null,
    mint: 'M2',
    name: 'DogWifJob',
    solana_mint: 'JobMint',
    symbol: 'JOB',
    units: '4000000000',
  }
  assert.equal(holdingFor([wif, job], { coinId: 'dogwifcoin' }), wif)
  assert.equal(holdingFor([wif, job], { solanaMint: 'JobMint' }), job)
  assert.equal(holdingFor([wif, job], { coinId: 'bonk' }), undefined)
})
