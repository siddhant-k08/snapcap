import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Holding } from './portfolio.ts'
import { earnedLabel, type Position, positionsFor, stakedValue, stakeError, walletUnits, withStaked } from './stake.ts'

const position: Position = {
  amount: '2000000000',
  coinId: 'dogwifcoin',
  earnedLamports: '0',
  earnedTokens: '0',
  id: 'a',
  lamports: '4000000',
  mint: 'MIRROR',
  name: 'dogwifhat',
  solanaMint: null,
  symbol: 'WIF',
}
const holding: Holding = {
  amount: 3,
  coin_id: 'dogwifcoin',
  mint: 'MIRROR',
  name: 'dogwifhat',
  solana_mint: null,
  symbol: 'WIF',
  units: '3000000000',
}

test('staked tokens still count as yours, on the same row as what is in the wallet', () => {
  assert.deepEqual(withStaked([holding], [position]), [
    { ...holding, amount: 5, staked: [position], units: '5000000000' },
  ])
  assert.deepEqual(withStaked([holding], []), [{ ...holding, staked: [] }])
})

test('a token that is fully staked keeps its row', () => {
  assert.deepEqual(withStaked([], [position, { ...position, id: 'b' }]), [
    {
      amount: 4,
      coin_id: 'dogwifcoin',
      mint: 'MIRROR',
      name: 'dogwifhat',
      solana_mint: null,
      staked: [position, { ...position, id: 'b' }],
      symbol: 'WIF',
      units: '4000000000',
    },
  ])
})

test('finds the positions of one token by coin id, else by Solana mint', () => {
  const onchain = { ...position, coinId: null, id: 'c', solanaMint: 'SoMint' }
  assert.deepEqual(positionsFor([position, onchain], { coinId: 'dogwifcoin' }), [position])
  assert.deepEqual(positionsFor([position, onchain], { solanaMint: 'SoMint' }), [onchain])
  assert.deepEqual(positionsFor([position], {}), [])
})

test('says what a position has earned, in the token when it can be and in SOL otherwise', () => {
  assert.equal(earnedLabel(position), 'No reward yet')
  assert.equal(earnedLabel({ ...position, earnedLamports: '600', earnedTokens: '30000' }), '+0.00003 WIF earned')
  assert.equal(earnedLabel({ ...position, earnedLamports: '600' }), '+0.0000006 SOL earned')
})

test('keeps a stake between 0.001 and 0.25 SOL by its value', () => {
  assert.equal(stakeError(0.01), undefined)
  assert.equal(stakeError(undefined), undefined)
  assert.match(stakeError(0.0009)!, /at least 0.001 SOL/)
  assert.match(stakeError(0.26)!, /at most 0.25 SOL/)
})

test('splits a find into what is in the wallet and what is staked', () => {
  const [find] = withStaked([holding], [{ ...position, earnedTokens: '500000000' }])
  assert.equal(walletUnits(find), 3_000_000_000n)
  assert.deepEqual(
    stakedValue([find], () => 2, 100),
    { earnedUsd: 1, usd: 4 },
  )
  assert.deepEqual(
    stakedValue([find], () => undefined, 100),
    { earnedUsd: 0, usd: 0 },
  )
})
