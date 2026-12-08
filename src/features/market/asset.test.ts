import assert from 'node:assert/strict'
import { test } from 'node:test'

import { chartCloses, chartPool, formatAge, formatCompactUsd, sparklinePath, verdict } from './asset.ts'
import { rank, type Signals } from './rank.ts'

const MINT = 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm'
const pool = (address: string, base: string) => ({
  attributes: { address },
  relationships: { base_token: { data: { id: `solana_${base}` } } },
})

test('charts the first pool where the token is the base, not the quote', () => {
  const pools = { data: [pool('quoted', 'other'), pool('based', MINT), pool('second', MINT)] }
  assert.equal(chartPool(pools, MINT), 'based')
  assert.equal(chartPool({ data: [pool('quoted', 'other')] }, MINT), undefined)
})

test('reads closes oldest first', () => {
  const ohlcv = {
    data: {
      attributes: {
        ohlcv_list: [
          [3, 0, 0, 0, 30, 0],
          [2, 0, 0, 0, 20, 0],
          [1, 0, 0, 0, 10, 0],
        ],
      },
    },
  }
  assert.deepEqual(chartCloses(ohlcv), [10, 20, 30])
})

test('draws a sparkline that fills the box, low at the bottom', () => {
  assert.equal(sparklinePath([1, 3, 2], 100, 50), 'M0 50 L50 0 L100 25')
  assert.equal(sparklinePath([5, 5], 100, 50), 'M0 25 L100 25')
  assert.equal(sparklinePath([5], 100, 50), '')
})

const NOW = Date.parse('2026-12-09T00:00:00Z')
const solid: Signals = {
  address: MINT,
  createdAt: '2023-11-20T00:00:00Z',
  freezeRevoked: true,
  gtScore: 80,
  honeypot: false,
  liquidityUsd: 2_000_000,
  mintRevoked: true,
  top10Percent: 40,
}
const drained: Signals = { ...solid, address: 'clone', createdAt: '2026-12-01T00:00:00Z', liquidityUsd: 500 }

test('calls the top-ranked safe token the original and others lookalikes', () => {
  const report = rank([drained, solid], NOW)
  assert.deepEqual(verdict(report, MINT), { label: 'Original', reasons: [] })
  assert.deepEqual(verdict(report, 'clone'), { label: 'Lookalike', reasons: ['Low liquidity'] })
})

test('explains every risk it finds', () => {
  const bad = { ...solid, honeypot: true, liquidityUsd: 100, mintRevoked: false, top10Percent: 95 }
  assert.deepEqual(verdict(rank([bad], NOW), MINT), {
    label: 'Unverified',
    reasons: ['Cannot be sold', 'Low liquidity', 'Few wallets hold most supply', 'More can be minted'],
  })
  assert.equal(verdict(rank([], NOW), MINT), undefined)
})

test('formats ages and dollar amounts compactly', () => {
  assert.equal(formatAge('2023-11-20T00:00:00Z', NOW), '3y')
  assert.equal(formatAge('2026-09-01T00:00:00Z', NOW), '3mo')
  assert.equal(formatAge('2026-12-05T00:00:00Z', NOW), '4d')
  assert.equal(formatAge('2026-12-08T21:00:00Z', NOW), '3h')
  assert.equal(formatAge(undefined, NOW), 'Unknown age')
  assert.equal(formatCompactUsd(3_436_962), '$3.4M')
  assert.equal(formatCompactUsd(51_319), '$51K')
  assert.equal(formatCompactUsd(812), '$812')
  assert.equal(formatCompactUsd(undefined), 'No liquidity data')
})
