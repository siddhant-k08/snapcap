import assert from 'node:assert/strict'
import { test } from 'node:test'

import { plural } from './format.ts'

test('says one lookalike, not one lookalikes', () => {
  assert.equal(plural(1, 'lookalike'), '1 lookalike')
  assert.equal(plural(27, 'lookalike'), '27 lookalikes')
  assert.equal(plural(0, 'lookalike'), '0 lookalikes')
})

test('a missing or null 24h change formats to nothing instead of crashing', async () => {
  const { formatChange, formatUsd } = await import('./format.ts')
  assert.equal(formatChange(null), undefined)
  assert.equal(formatChange(undefined), undefined)
  assert.equal(formatChange(Number.NaN), undefined)
  assert.equal(formatChange(-6.43), '-6.4%')
  assert.equal(formatUsd(null), 'No price')
})

test('profit and loss reads as money to the cent and a percent with one decimal', async () => {
  const { formatPnl } = await import('./format.ts')
  assert.equal(formatPnl({ percent: 20, usd: 0.04 }), '+$0.04 (+20.0%)')
  assert.equal(formatPnl({ percent: -50, usd: -0.1 }), '-$0.10 (-50.0%)')
  assert.equal(formatPnl({ percent: 0.04, usd: 0.0004 }), '+$0.00 (+0.0%)')
})

test('a P&L that rounds to +$0.00 is coloured as a gain, a real loss as a loss', async () => {
  const { formatPnl, pnlUp } = await import('./format.ts')
  const tiny = { percent: -0.1, usd: -0.0004 }
  assert.equal(formatPnl(tiny).startsWith('+'), true)
  assert.equal(pnlUp(tiny), true)
  assert.equal(pnlUp({ usd: -0.01 }), false)
})

test('tiny prices keep three significant digits in plain decimals, never e-notation', async () => {
  const { formatUsd } = await import('./format.ts')
  assert.equal(formatUsd(2.75e-9), '$0.00000000275')
  assert.equal(formatUsd(0.00000189), '$0.00000189')
  assert.equal(formatUsd(0.118), '$0.118')
  assert.equal(formatUsd(0.12), '$0.120')
  assert.equal(formatUsd(0), '$0.00')
  assert.equal(formatUsd(47877.7), '$47,877.70')
})
