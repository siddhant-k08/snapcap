import assert from 'node:assert/strict'
import { test } from 'node:test'

import { follow, isFollowing, MAX_FOLLOWS, unfollow } from './follows.ts'

const ME = '4aQqdp7ZFv3TaCaFRMgYTtDfakWQT3SA42UmveVFQuBn'
const ALICE = '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin'
const BOB = 'DKL92bc1PSzTTpaTX3qpN8zMRQZrwdtUFfjomXCDKimr'

test('follows people, most recently followed first, once each', () => {
  const list = follow(follow(follow([], ALICE, ME), BOB, ME), ALICE, ME)
  assert.deepEqual(list, [ALICE, BOB])
  assert.equal(isFollowing(list, ALICE), true)
  assert.equal(isFollowing(list, ME), false)
})

test('you cannot follow yourself, and junk is ignored', () => {
  assert.deepEqual(follow([], ME, ME), [])
  assert.deepEqual(follow([], 'not a wallet', ME), [])
})

test('unfollowing removes only that person', () => {
  assert.deepEqual(unfollow([BOB, ALICE], BOB), [ALICE])
  assert.deepEqual(unfollow([ALICE], BOB), [ALICE])
})

test(`keeps at most ${MAX_FOLLOWS}, dropping the oldest`, () => {
  const letters = 'abcdefghijkmnopqrstuvwxyz'
  const wallet = (i: number) => `${'1'.repeat(30)}${letters[Math.floor(i / 25)]}${letters[i % 25]}`
  let list: string[] = []
  for (let i = 0; i < MAX_FOLLOWS + 3; i++) list = follow(list, wallet(i), ME)
  assert.equal(list.length, MAX_FOLLOWS)
  assert.equal(list[0], wallet(MAX_FOLLOWS + 2))
  assert.equal(list.includes(wallet(0)), false)
})
