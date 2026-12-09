import assert from 'node:assert/strict'
import { test } from 'node:test'

import { plural } from './format.ts'

test('says one lookalike, not one lookalikes', () => {
  assert.equal(plural(1, 'lookalike'), '1 lookalike')
  assert.equal(plural(27, 'lookalike'), '27 lookalikes')
  assert.equal(plural(0, 'lookalike'), '0 lookalikes')
})
