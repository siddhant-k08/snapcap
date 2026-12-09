import assert from 'node:assert/strict'
import { test } from 'node:test'

import { MAX_MINT_QUOTES, quoteTargets, spotKey } from './feed.ts'

const row = (coin_id: string | null, solana_mint: string | null) => ({ coin_id, solana_mint })

test('a spot is keyed by its CoinGecko id, else its Solana mint', () => {
  assert.equal(spotKey(row('dogwifcoin', 'EKpQ')), 'dogwifcoin')
  assert.equal(spotKey(row(null, 'EKpQ')), 'EKpQ')
  assert.equal(spotKey(row(null, null)), undefined)
})

test('splits tokens into one batched price call and a few on-chain lookups', () => {
  const { coinIds, mints } = quoteTargets([
    row('dogwifcoin', 'EKpQ'),
    row('solana', null),
    row('dogwifcoin', 'EKpQ'),
    row(null, 'MintA'),
    row(null, 'MintA'),
    row(null, null),
  ])
  assert.deepEqual(coinIds, ['dogwifcoin', 'solana'])
  assert.deepEqual(mints, ['MintA'])
})

test('caps on-chain lookups, newest tokens first, so a busy feed stays cheap', () => {
  const rows = Array.from({ length: MAX_MINT_QUOTES + 5 }, (_, i) => row(null, `Mint${i}`))
  const { mints } = quoteTargets(rows)
  assert.equal(mints.length, MAX_MINT_QUOTES)
  assert.equal(mints[0], 'Mint0')
})

test('sorts coin ids so the same feed always reuses the same cache entry', () => {
  assert.deepEqual(quoteTargets([row('b', null), row('a', null)]).coinIds, ['a', 'b'])
})
