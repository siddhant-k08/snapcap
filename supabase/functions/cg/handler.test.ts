import assert from 'node:assert/strict'
import { test } from 'node:test'

import { type CacheEntry, handle } from './handler.ts'

const MINT = 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm'
const INFO = `/onchain/networks/solana/tokens/${MINT}/info`

function setup(status = 200) {
  const calls: { url: string; key: string | null }[] = []
  const store = new Map<string, CacheEntry>()
  let time = 1_000_000
  const deps = {
    apiKey: 'test-key',
    cache: {
      get: async (key: string) => store.get(key),
      set: async (key: string, entry: CacheEntry) => void store.set(key, entry),
    },
    fetch: (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), key: new Headers(init?.headers).get('x-cg-pro-api-key') })
      return new Response(JSON.stringify({ n: calls.length }), { status })
    }) as typeof fetch,
    now: () => time,
  }
  const get = (path: string) => handle(new Request(`https://x.supabase.co/cg${path}`), deps)
  return { calls, deps, get, advance: (ms: number) => (time += ms) }
}

test('proxies an allowed path with the key, then serves it from cache', async () => {
  const { calls, get } = setup()
  const first = await get(INFO)
  const second = await get(INFO)

  assert.equal(first.headers.get('x-cache'), 'MISS')
  assert.equal(second.headers.get('x-cache'), 'HIT')
  assert.deepEqual(await second.json(), { n: 1 })
  assert.deepEqual(calls, [{ url: `https://pro-api.coingecko.com/api/v3${INFO}`, key: 'test-key' }])
})

test('refetches after the TTL', async () => {
  const { advance, calls, get } = setup()
  await get('/simple/price?ids=solana&vs_currencies=usd')
  advance(61_000)
  await get('/simple/price?ids=solana&vs_currencies=usd')
  assert.equal(calls.length, 2)
})

test('ignores unknown parameters and parameter order in the cache key', async () => {
  const { calls, get } = setup()
  await get('/simple/price?ids=solana&vs_currencies=usd')
  await get('/simple/price?vs_currencies=usd&junk=1&ids=solana')
  assert.equal(calls.length, 1)
  assert.ok(!calls[0].url.includes('junk'))
})

test('rejects paths outside the allowlist without calling CoinGecko', async () => {
  const { calls, get } = setup()
  for (const path of ['/key', '/coins/list/new', `${INFO}/../../../../../key`, '/coins/a%2F..%2Fkey', '']) {
    assert.equal((await get(path)).status, 404, path)
  }
  assert.equal(calls.length, 0)
})

test('rejects non-GET requests', async () => {
  const { deps } = setup()
  const res = await handle(new Request('https://x.supabase.co/cg/search?query=wif', { method: 'POST' }), deps)
  assert.equal(res.status, 405)
})

test('passes upstream errors through and does not cache them', async () => {
  const { calls, get } = setup(429)
  assert.equal((await get(INFO)).status, 429)
  await get(INFO)
  assert.equal(calls.length, 2)
})

test('still answers when the cache is unavailable', async () => {
  const { deps } = setup()
  const broken = async () => {
    throw new Error('db down')
  }
  const res = await handle(new Request(`https://x.supabase.co/cg${INFO}`), {
    ...deps,
    cache: { get: broken, set: broken },
  })
  assert.equal(res.status, 200)
})

test('forwards the tokens parameter for tokenized assets', async () => {
  const { calls, get } = setup()
  await get('/rwas/gold?tokens=true')
  assert.ok(calls[0].url.endsWith('/rwas/gold?tokens=true'))
})

test('forwards the flags that trim a coin page to its market data', async () => {
  const { calls, get } = setup()
  await get('/coins/dogwifcoin?localization=false&tickers=false&community_data=false&developer_data=false')
  assert.ok(
    calls[0].url.endsWith(
      '/coins/dogwifcoin?community_data=false&developer_data=false&localization=false&tickers=false',
    ),
  )
})

test('serves trending coins and trending Solana pools for the Search tab', async () => {
  const { calls, get } = setup()
  assert.equal((await get('/search/trending')).status, 200)
  assert.equal((await get('/onchain/networks/solana/trending_pools?include=base_token')).status, 200)
  assert.ok(calls[0].url.endsWith('/search/trending'))
  assert.ok(calls[1].url.endsWith('/onchain/networks/solana/trending_pools?include=base_token'))
  // Other networks stay closed.
  assert.equal((await get('/onchain/networks/eth/trending_pools')).status, 404)
})
