import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { resolve } from './resolve.ts'

const MINT = 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm'
const fixture = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'))

const RESPONSES: Record<string, unknown> = {
  '/coins/dogwifcoin': fixture('coin-wif'),
  '/onchain/search/pools?query=WIF&network=solana&include=base_token': fixture('pools-wif'),
  '/rwas/gold?tokens=true': fixture('rwa-gold'),
  '/rwas/list': fixture('rwas-list'),
  '/rwas/tesla?tokens=true': fixture('rwa-tesla'),
  '/search?query=WIF': fixture('search-wif'),
  '/search?query=dogwifhat': fixture('search-wif'),
  [`/onchain/networks/solana/tokens/${MINT}`]: {
    data: { attributes: { address: MINT, coingecko_coin_id: 'dogwifcoin', name: 'dogwifhat', symbol: '$WIF' } },
  },
}

async function get(path: string) {
  if (path.startsWith('/onchain/search/pools') && !(path in RESPONSES)) return { included: [] }
  if (!(path in RESPONSES)) throw new Error(`unexpected request ${path}`)
  return RESPONSES[path]
}

test('ticker WIF resolves to dogwifhat on its Solana mint first', async () => {
  const [first] = await resolve({ kind: 'ticker', query: '$wif' }, get)
  assert.equal(first.name, 'dogwifhat')
  assert.equal(first.coinId, 'dogwifcoin')
  assert.equal(first.solanaMint, MINT)
})

test('ticker results list each token once and only with that symbol', async () => {
  const results = await resolve({ kind: 'ticker', query: 'WIF' }, get)
  assert.ok(results.every((c) => c.symbol === 'WIF' || c.name.toLowerCase() === 'dogwifhat'))
  assert.equal(results.filter((c) => c.coinId === 'dogwifcoin' || c.solanaMint === MINT).length, 1)
})

test('name resolves to the coin with that name', async () => {
  const [first] = await resolve({ kind: 'name', query: 'dogwifhat' }, get)
  assert.equal(first.solanaMint, MINT)
})

test('address resolves to that exact token', async () => {
  const results = await resolve({ kind: 'address', query: MINT }, get)
  assert.deepEqual(results, [{ coinId: 'dogwifcoin', name: 'dogwifhat', solanaMint: MINT, symbol: 'WIF' }])
})

test('TSLA resolves to tokenized Tesla, Solana first', async () => {
  const results = await resolve({ kind: 'asset', query: 'TSLA' }, get)
  assert.equal(results[0].coinId, 'tesla-xstock')
  assert.equal(results[0].issuer, 'xStocks')
  assert.equal(results.length, 2)
})

test('gold resolves to PAXG and XAUT', async () => {
  const results = await resolve({ kind: 'asset', query: 'gold' }, get)
  assert.deepEqual(
    results.map((c) => c.symbol),
    ['PAXG', 'XAUT'],
  )
})

test('unknown assets resolve to nothing', async () => {
  assert.deepEqual(await resolve({ kind: 'asset', query: 'Acme Widgets' }, get), [])
})

test('finds copies by ticker or name across result pages', async () => {
  const pool = (address: string, name: string, symbol: string) => ({ attributes: { address, name, symbol } })
  const extra: Record<string, unknown> = {
    '/onchain/search/pools?query=WIF&network=solana&include=base_token&page=2': {
      included: [pool('page2', 'Fake', 'wif'), pool('other', 'cat wif sword', 'SWORD')],
    },
    '/onchain/search/pools?query=dogwifhat&network=solana&include=base_token': {
      included: [pool('namecopy', 'Dog Wif Hat', 'DWH'), pool('page2', 'Fake', 'wif')],
    },
  }
  const results = await resolve({ kind: 'ticker', query: 'WIF' }, async (path) => extra[path] ?? get(path))
  const mints = results.map((c) => c.solanaMint)

  assert.ok(mints.includes('page2'))
  assert.ok(mints.includes('namecopy'))
  assert.ok(!mints.includes('other'), 'a different name and ticker is not a copy')
  assert.equal(new Set(mints.filter(Boolean)).size, mints.filter(Boolean).length)
})

test('a coin picked without its mint takes the one resolved for the same coin', async () => {
  const { withMint } = await import('./resolve.ts')
  const wif = { coinId: 'dogwifcoin', name: 'dogwifhat', symbol: 'WIF' }
  const found = [
    { ...wif, solanaMint: 'EKpQ' },
    { name: 'Copy', solanaMint: 'Copy1', symbol: 'WIF' },
  ]
  assert.equal(withMint(wif, found).solanaMint, 'EKpQ')
  // Nothing resolved yet, another coin, or a mint already known: left as it was.
  assert.equal(withMint(wif, undefined), wif)
  assert.equal(withMint({ ...wif, coinId: 'other' }, found).solanaMint, undefined)
  assert.equal(withMint({ ...wif, solanaMint: 'Mine' }, found).solanaMint, 'Mine')
})
