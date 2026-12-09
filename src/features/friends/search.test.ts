import assert from 'node:assert/strict'
import { test } from 'node:test'

import { parseSearch } from './search.ts'

const ADDRESS = '4aQqdp7ZFv3TaCaFRMgYTtDfakWQT3SA42UmveVFQuBn'

test('a pasted wallet address is an address', () => {
  assert.deepEqual(parseSearch(`  ${ADDRESS}\n`), { address: ADDRESS })
})

test('a .skr name, with or without the suffix or an @, is a name', () => {
  assert.deepEqual(parseSearch('alice.skr'), { name: 'alice.skr' })
  assert.deepEqual(parseSearch('@Alice'), { name: 'alice.skr' })
  assert.deepEqual(parseSearch(' bob-2 '), { name: 'bob-2.skr' })
})

test('says what is wrong with anything else', () => {
  assert.deepEqual(parseSearch(''), { error: 'Enter a .skr name or a wallet address.' })
  assert.deepEqual(parseSearch('alice.sol'), { error: 'That is not a .skr name or a wallet address.' })
  assert.deepEqual(parseSearch('not a name'), { error: 'That is not a .skr name or a wallet address.' })
  assert.deepEqual(parseSearch('abc$def'), { error: 'That is not a .skr name or a wallet address.' })
})
