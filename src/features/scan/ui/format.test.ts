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
