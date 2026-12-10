import assert from 'node:assert/strict'
import { test } from 'node:test'

import { addRecent, coinRows, poolRows, searchKind, stockRows, trendingCoins } from './search.ts'

const MINT = 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm'

test('waits for two characters and spots a pasted mint', () => {
  assert.equal(searchKind(' '), undefined)
  assert.equal(searchKind('w'), undefined)
  assert.equal(searchKind('wi'), 'text')
  assert.equal(searchKind(` ${MINT} `), 'address')
  assert.equal(searchKind('dogwifhat'), 'text')
})

test('a coin opens by name and keeps its picture', () => {
  const [row] = coinRows([{ id: 'dogwifcoin', large: 'wif.png', name: 'dogwifhat', symbol: 'wif' }])
  assert.deepEqual(row, {
    best: { coinId: 'dogwifcoin', image: 'wif.png', name: 'dogwifhat', symbol: 'WIF' },
    key: 'coin:dogwifcoin',
    name: 'dogwifhat',
    open: { kind: 'name', query: 'dogwifhat' },
    symbol: 'WIF',
  })
})

test('coins stop at six', () => {
  const coins = Array.from({ length: 9 }, (_, i) => ({ id: `c${i}`, name: `C${i}`, symbol: `c${i}` }))
  assert.equal(coinRows(coins).length, 6)
})

const pools = {
  data: [
    {
      attributes: { base_token_price_usd: '0.5', price_change_percentage: { h24: '-12.5' } },
      relationships: { base_token: { data: { id: `solana_${MINT}` } } },
    },
    {
      attributes: { base_token_price_usd: '0.49', price_change_percentage: { h24: '1' } },
      relationships: { base_token: { data: { id: `solana_${MINT}` } } },
    },
    {
      attributes: { base_token_price_usd: '2', price_change_percentage: { h24: null } },
      relationships: { base_token: { data: { id: 'solana_Other111' } } },
    },
  ],
  included: [
    { attributes: { address: MINT, image_url: 'w.png', name: 'Wif Copy', symbol: 'wif' }, id: `solana_${MINT}` },
    {
      attributes: { address: 'Other111', coingecko_coin_id: 'dogwifcoin', name: 'dogwifhat', symbol: 'WIF' },
      id: 'solana_Other111',
    },
  ],
}

test('a Solana token opens by its mint, priced from its first pool, once', () => {
  const rows = poolRows(pools)
  assert.equal(rows.length, 2)
  assert.deepEqual(rows[0], {
    best: { image: 'w.png', name: 'Wif Copy', solanaMint: MINT, symbol: 'WIF' },
    change24h: -12.5,
    key: `mint:${MINT}`,
    name: 'Wif Copy',
    open: { kind: 'address', query: MINT },
    symbol: 'WIF',
    usd: 0.5,
  })
  assert.equal(rows[1]?.change24h, undefined)
})

test('a token already listed as a coin is left out of the Solana group', () => {
  const rows = poolRows(pools, new Set(['dogwifcoin']))
  assert.deepEqual(
    rows.map((r) => r.key),
    [`mint:${MINT}`],
  )
})

test('tokenized stocks match on name or ticker and open as an asset', () => {
  const list = [
    { id: 'tesla', name: 'Tesla', symbol: 'TSLA' },
    { id: 'apple', name: 'Apple', symbol: 'AAPL' },
    { id: 'gold', name: 'Gold', symbol: 'XAU' },
  ]
  assert.deepEqual(
    stockRows(list, 'tsl').map((r) => r.open),
    [{ kind: 'asset', query: 'tesla' }],
  )
  assert.deepEqual(
    stockRows(list, 'APP').map((r) => r.name),
    ['Apple'],
  )
  assert.deepEqual(stockRows(list, 'zz'), [])
})

test('trending coins carry their dollar price and 24h move', () => {
  const rows = trendingCoins({
    coins: [
      {
        item: {
          data: { price: 0.0033, price_change_percentage_24h: { usd: 0.44, eur: 0.41 } },
          id: 'pudgy-penguins',
          large: 'p.png',
          name: 'Pudgy Penguins',
          symbol: 'PENGU',
        },
      },
      { item: { id: 'no-data', name: 'Bare', symbol: 'b' } },
    ],
  })
  assert.equal(rows[0]?.usd, 0.0033)
  assert.equal(rows[0]?.change24h, 0.44)
  assert.deepEqual(rows[0]?.open, { kind: 'name', query: 'Pudgy Penguins' })
  assert.equal(rows[1]?.usd, undefined)
})

test('recent searches put the newest first, drop repeats and keep eight', () => {
  const row = (n: number) => coinRows([{ id: `c${n}`, name: `C${n}`, symbol: `c${n}` }])[0]!
  let recent = [row(1), row(2)]
  recent = addRecent(recent, row(2))
  assert.deepEqual(
    recent.map((r) => r.key),
    ['coin:c2', 'coin:c1'],
  )
  for (let n = 3; n < 12; n++) recent = addRecent(recent, row(n))
  assert.equal(recent.length, 8)
  assert.equal(recent[0]?.key, 'coin:c11')
})
