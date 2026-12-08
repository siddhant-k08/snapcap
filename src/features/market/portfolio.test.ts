import assert from 'node:assert/strict'
import { test } from 'node:test'

import { holdingsFrom, type MirrorMint, scanRow, timeAgo, totalUsd } from './portfolio.ts'

const WIF_MIRROR: MirrorMint = {
  coin_id: 'dogwifcoin',
  mint: 'Mirror1',
  name: 'dogwifhat',
  solana_mint: null,
  symbol: 'WIF',
}
const account = (mint: string, amount: string, decimals = 9) => ({
  account: { data: { parsed: { info: { mint, tokenAmount: { amount, decimals } } } } },
})

test('keeps only mirror tokens with a balance, as whole-token amounts', () => {
  const accounts = [account('Mirror1', '4912240431'), account('Other', '5'), account('Mirror1', '0')]
  assert.deepEqual(holdingsFrom(accounts, [WIF_MIRROR]), [{ ...WIF_MIRROR, amount: 4.912240431 }])
})

test('adds up accounts for the same mirror', () => {
  const [holding] = holdingsFrom([account('Mirror1', '1000000000'), account('Mirror1', '500000000')], [WIF_MIRROR])
  assert.equal(holding.amount, 1.5)
})

test('values holdings at live prices, skipping unpriced ones', () => {
  const holdings = [
    { ...WIF_MIRROR, amount: 10 },
    { ...WIF_MIRROR, coin_id: null, mint: 'Mirror2', solana_mint: 'Mint2', symbol: 'X', amount: 3 },
    { ...WIF_MIRROR, coin_id: 'nopriced', mint: 'Mirror3', amount: 7 },
  ]
  const prices = { Mint2: 0.5, dogwifcoin: 0.12 }
  assert.equal(totalUsd(holdings, prices), 10 * 0.12 + 3 * 0.5)
})

test('turns a scan into a feed row, trimmed to the table limits', () => {
  const row = scanRow({
    best: { coinId: 'dogwifcoin', image: 'https://coin-images.coingecko.com/x.png', name: 'dogwifhat', symbol: 'WIF' },
    query: { kind: 'ticker', query: '$wif' },
    wallet: 'BCB7THm5Vt3wcyVLwXAn6GRtwvjmUbUgLiiXFXeXeiAB',
  })
  assert.deepEqual(row, {
    coin_id: 'dogwifcoin',
    image: 'https://coin-images.coingecko.com/x.png',
    kind: 'ticker',
    name: 'dogwifhat',
    query: '$wif',
    solana_mint: null,
    symbol: 'WIF',
    wallet: 'BCB7THm5Vt3wcyVLwXAn6GRtwvjmUbUgLiiXFXeXeiAB',
  })

  const long = scanRow({
    best: { image: 'https://evil.example/x.png', name: 'n'.repeat(99), solanaMint: 'Mint2', symbol: 'S'.repeat(30) },
    query: { kind: 'address', query: 'q'.repeat(99) },
    wallet: undefined,
  })
  assert.equal(long.name.length, 64)
  assert.equal(long.symbol.length, 16)
  assert.equal(long.query.length, 64)
  assert.equal(long.image, null, 'only CoinGecko images are stored')
  assert.equal(long.wallet, null)
})

test('says how long ago something happened', () => {
  const now = Date.parse('2026-12-09T12:00:00Z')
  assert.equal(timeAgo('2026-12-09T11:59:40Z', now), 'just now')
  assert.equal(timeAgo('2026-12-09T11:45:00Z', now), '15m ago')
  assert.equal(timeAgo('2026-12-09T09:00:00Z', now), '3h ago')
  assert.equal(timeAgo('2026-12-07T12:00:00Z', now), '2d ago')
})
