import assert from 'node:assert/strict'
import { test } from 'node:test'

import { dayChangeUsd, holdingsFrom, type MirrorMint, scanRow, timeAgo, totalUsd, walletTotal } from './portfolio.ts'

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
  assert.deepEqual(holdingsFrom(accounts, [WIF_MIRROR]), [{ ...WIF_MIRROR, amount: 4.912240431, units: '4912240431' }])
})

test('adds up accounts for the same mirror', () => {
  const [holding] = holdingsFrom([account('Mirror1', '1000000000'), account('Mirror1', '500000000')], [WIF_MIRROR])
  assert.equal(holding.amount, 1.5)
  // Exact base units, so selling all of it never leaves dust or asks for more than is there.
  assert.equal(holding.units, '1500000000')
})

test('values holdings at live prices, skipping unpriced ones', () => {
  const holdings = [
    { ...WIF_MIRROR, amount: 10, units: '10000000000' },
    {
      ...WIF_MIRROR,
      coin_id: null,
      mint: 'Mirror2',
      solana_mint: 'Mint2',
      symbol: 'X',
      amount: 3,
      units: '3000000000',
    },
    { ...WIF_MIRROR, coin_id: 'nopriced', mint: 'Mirror3', amount: 7, units: '7000000000' },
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

test('a value that rose 25% today was worth 80% of it yesterday', () => {
  assert.ok(Math.abs(dayChangeUsd(125, 25) - 25) < 1e-9)
  assert.ok(Math.abs(dayChangeUsd(90, -10) - -10) < 1e-9)
  assert.equal(dayChangeUsd(50, undefined), 0)
})

test('totals the wallet: SOL at its price plus every find, with the day move', () => {
  const total = walletTotal({
    finds: [
      { change24h: 25, usd: 125 },
      { change24h: undefined, usd: 10 },
    ],
    lamports: 2_000_000_000n,
    sol: { change24h: -10, usd: 45 },
  })
  assert.equal(total.solUsd, 90)
  assert.equal(total.findsUsd, 135)
  assert.equal(total.usd, 225)
  // +25 from the first find, -10 from SOL, nothing known for the second find.
  assert.ok(Math.abs(total.dayChangeUsd - 15) < 1e-9)
})

test('counts SOL as unpriced rather than zero when its price is missing', () => {
  const total = walletTotal({ finds: [], lamports: 1_000_000_000n, sol: undefined })
  assert.equal(total.solUsd, undefined)
  assert.equal(total.usd, 0)
})
