import assert from 'node:assert/strict'
import { test } from 'node:test'

import { cardChange, cardVerdict } from './share.ts'

test('the card says whether it is the original, and against how many copies', () => {
  assert.equal(cardVerdict('Original', 3), 'The original, checked against 3 lookalikes')
  assert.equal(cardVerdict('Original', 1), 'The original, checked against 1 lookalike')
  assert.equal(cardVerdict('Original', 0), 'The original')
  assert.equal(cardVerdict('Lookalike', 2), 'A lookalike, not the original')
  assert.equal(cardVerdict('Unverified', 0), 'Not verified')
  assert.equal(cardVerdict(undefined, 0), undefined)
})

test('the 24h move reads as today, or not at all', () => {
  assert.equal(cardChange(2.04), '+2.0% today')
  assert.equal(cardChange(-6.43), '-6.4% today')
  assert.equal(cardChange(undefined), undefined)
})
