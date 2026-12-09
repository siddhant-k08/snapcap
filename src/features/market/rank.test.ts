import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { rank, type Signals, toSignals, trustFactors } from './rank.ts'

const NOW = Date.parse('2026-12-09T00:00:00Z')
const raw = JSON.parse(readFileSync(new URL('./fixtures/wif-lookalikes.json', import.meta.url), 'utf8'))
const wifs: Signals[] = raw.map((r: Parameters<typeof toSignals>[0]) => toSignals(r))

const solid: Signals = {
  address: 'a',
  createdAt: '2024-01-01T00:00:00Z',
  freezeRevoked: true,
  gtScore: 80,
  honeypot: false,
  liquidityUsd: 2_000_000,
  mintRevoked: true,
  top10Percent: 20,
}

test('reads signals from real CoinGecko responses', () => {
  const wif = wifs[0]
  assert.equal(wif.address, 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm')
  assert.equal(wif.createdAt, '2023-11-20T20:10:04Z')
  assert.equal(wif.mintRevoked, true)
  assert.equal(wif.top10Percent, 44.8785)
  assert.ok(wif.liquidityUsd! > 2_000_000)
})

test('ranks the original first among real lookalikes, in any input order', () => {
  const report = rank([...wifs].reverse(), NOW)
  assert.equal(report.original?.address, wifs[0].address)
  assert.equal(report.ranked[0].address, wifs[0].address)
  assert.equal(report.cloneCount, wifs.length - 1)
})

test('flags drained and concentrated clones and reports their share', () => {
  const report = rank(wifs, NOW)
  const risky = report.ranked.filter((t) => t.risky).map((t) => t.address.slice(0, 4))
  assert.deepEqual(risky.sort(), ['5CiS', 'BHtY'])
  assert.equal(report.riskyShare, 2 / 7)
})

test('each good signal raises the score', () => {
  const score = (change: Partial<Signals>) => rank([{ ...solid, ...change }], NOW).ranked[0].score
  const worse: Partial<Signals>[] = [
    { liquidityUsd: 5_000 },
    { createdAt: '2026-12-01T00:00:00Z' },
    { top10Percent: 75 },
    { gtScore: 20 },
    { mintRevoked: false },
    { freezeRevoked: undefined },
  ]
  for (const change of worse) assert.ok(score(change) < score({}), JSON.stringify(change))
})

test('names no original when nothing is trustworthy', () => {
  const junk = { ...solid, createdAt: undefined, gtScore: 10, liquidityUsd: 100, top10Percent: 99 }
  const report = rank([junk, { ...junk, address: 'b' }], NOW)
  assert.equal(report.original, undefined)
  assert.equal(report.cloneCount, 2)
  assert.equal(report.riskyShare, 1)
})

test('treats a honeypot as risky and never as the original', () => {
  const report = rank([{ ...solid, honeypot: true }], NOW)
  assert.equal(report.original, undefined)
  assert.equal(report.ranked[0].risky, true)
})

test('handles no tokens', () => {
  assert.deepEqual(rank([], NOW), { cloneCount: 0, original: undefined, ranked: [], riskyShare: 0 })
})

test('trust factors explain the score: a deep, old, spread token is near full on each', () => {
  const now = Date.parse('2026-12-09T00:00:00Z')
  const strong = trustFactors(
    { address: 'a', createdAt: '2023-01-01T00:00:00Z', honeypot: false, liquidityUsd: 2_000_000, top10Percent: 20 },
    now,
  )
  assert.ok(strong.liquidity > 0.95 && strong.age === 1 && strong.holders > 0.95)

  const unknown = trustFactors({ address: 'b', honeypot: false }, now)
  assert.deepEqual(unknown, { age: 0, holders: 0, liquidity: 0 })
})
