import assert from 'node:assert/strict'
import { test } from 'node:test'

import { whoLabel } from './who.ts'

const WALLET = '4aQqdp7ZFv3TaCaFRMgYTtDfakWQT3SA42UmveVFQuBn'

test('own scans read "You", even with a name', () => {
  assert.equal(whoLabel({ isMine: true, profile: { sgt: true, skr: 'me.skr' }, wallet: WALLET }), 'You')
})

test('shows the .skr name beside the short address', () => {
  assert.equal(
    whoLabel({ isMine: false, profile: { sgt: true, skr: 'alice.skr' }, wallet: WALLET }),
    'alice.skr (4aQq…QuBn)',
  )
})

test('falls back to a short address, then to Someone', () => {
  assert.equal(whoLabel({ isMine: false, profile: undefined, wallet: WALLET }), '4aQq…QuBn')
  assert.equal(whoLabel({ isMine: false, profile: { sgt: false, skr: null }, wallet: null }), 'Someone')
})
