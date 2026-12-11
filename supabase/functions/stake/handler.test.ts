import assert from 'node:assert/strict'
import { test } from 'node:test'

import { TradeError } from '../buy/handler.ts'
import { type Deps, handle, type PositionRow } from './handler.ts'

const WALLET = 'BCB7THm5Vt3wcyVLwXAn6GRtwvjmUbUgLiiXFXeXeiAB'
const ASSET = { coinId: 'dogwifcoin', name: 'dogwifhat', symbol: 'WIF' }
const ID = '0123456789abcdef01234567'
const ROW: PositionRow = {
  coin_id: 'dogwifcoin',
  id: ID,
  lamports: '10000000',
  mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
  name: 'dogwifhat',
  solana_mint: null,
  symbol: 'WIF',
  wallet: WALLET,
}

function fake(overrides: Partial<Deps> = {}) {
  const recorded: PositionRow[] = []
  const deps: Deps = {
    describe: async (rows) => ({ nextRewardHours: 22, positions: rows.map((row) => ({ id: row.id })) }),
    find: async (id) => (id === ID ? ROW : undefined),
    list: async () => [ROW],
    prepareStake: async () => ({ lastValidBlockHeight: 100n, row: ROW, transaction: 'tx' }),
    prepareUnstake: async () => ({
      amount: 5_000_000_000n,
      lastValidBlockHeight: 100n,
      mint: ROW.mint,
      rewardLamports: 600n,
      rewardTokens: 30_000n,
      transaction: 'tx',
    }),
    record: async (row) => void recorded.push(row),
    ...overrides,
  }
  return { deps, recorded }
}

const post = (body: object) => new Request('http://x', { body: JSON.stringify(body), method: 'POST' })

test('prepares a stake and records the position before handing out the transaction', async () => {
  const { deps, recorded } = fake()
  const response = await handle(post({ action: 'stake', amount: '5000000000', asset: ASSET, wallet: WALLET }), deps)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    lamports: '10000000',
    lastValidBlockHeight: '100',
    mint: ROW.mint,
    positionId: ID,
    transaction: 'tx',
  })
  assert.deepEqual(recorded, [ROW])
})

test('hands out no transaction when the position cannot be recorded, or it would be invisible', async () => {
  const { deps } = fake({
    record: async () => {
      throw new Error('db down')
    },
  })
  const response = await handle(post({ action: 'stake', amount: '5', asset: ASSET, wallet: WALLET }), deps)
  assert.equal(response.status, 502)
  assert.equal((await response.json()).transaction, undefined)
})

test('passes the rules refusal through to the user', async () => {
  const { deps } = fake({
    prepareStake: async () => {
      throw new TradeError("You don't hold any WIF to stake.")
    },
  })
  const response = await handle(post({ action: 'stake', amount: '5', asset: ASSET, wallet: WALLET }), deps)
  assert.equal(response.status, 422)
  assert.deepEqual(await response.json(), { error: "You don't hold any WIF to stake." })
})

test('unstakes only the wallet that owns the position', async () => {
  const { deps } = fake()
  const ok = await handle(post({ action: 'unstake', positionId: ID, wallet: WALLET }), deps)
  assert.equal(ok.status, 200)
  assert.deepEqual(await ok.json(), {
    amount: '5000000000',
    lastValidBlockHeight: '100',
    mint: ROW.mint,
    rewardLamports: '600',
    rewardTokens: '30000',
    transaction: 'tx',
  })
  const other = 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm'
  assert.equal((await handle(post({ action: 'unstake', positionId: ID, wallet: other }), deps)).status, 404)
  const unknown = 'ffffffffffffffffffffffff'
  assert.equal((await handle(post({ action: 'unstake', positionId: unknown, wallet: WALLET }), deps)).status, 404)
})

test('lists a wallet positions with the time to the next reward', async () => {
  const { deps } = fake()
  const response = await handle(post({ action: 'positions', wallet: WALLET }), deps)
  assert.deepEqual(await response.json(), { nextRewardHours: 22, positions: [{ id: ID }] })
})

test('rejects bad input', async () => {
  const { deps } = fake()
  for (const body of [
    { action: 'positions', wallet: 'nope' },
    { action: 'stake', amount: '0', asset: ASSET, wallet: WALLET },
    { action: 'stake', amount: '5', wallet: WALLET },
    { action: 'unstake', positionId: 'zz', wallet: WALLET },
    { action: 'drain', wallet: WALLET },
  ]) {
    assert.equal((await handle(post(body), deps)).status, 400, JSON.stringify(body))
  }
  assert.equal((await handle(new Request('http://x'), deps)).status, 405)
})
