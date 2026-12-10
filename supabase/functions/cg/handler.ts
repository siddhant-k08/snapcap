export interface CacheEntry {
  body: string
  expiresAt: number
}

export interface Deps {
  apiKey: string
  cache: {
    get: (key: string) => Promise<CacheEntry | undefined>
    set: (key: string, entry: CacheEntry) => Promise<void>
  }
  fetch: typeof fetch
  now: () => number
}

const BASE_URL = 'https://pro-api.coingecko.com/api/v3'
const ADDRESS = '[1-9A-HJ-NP-Za-km-z]{32,44}'
const ID = '[a-z0-9_-]+'
const SOLANA = '/onchain/networks/solana'
const TIMEFRAME = '(day|hour|minute)'

// Allowed CoinGecko paths and how long each response stays fresh, in seconds.
const ROUTES: [string, number][] = [
  ['/search', 600],
  ['/simple/price', 60],
  // The Search tab's lists before you type.
  ['/search/trending', 300],
  [`${SOLANA}/trending_pools`, 120],
  [`/coins/${ID}`, 120],
  ['/rwas/list', 3600],
  ['/rwas/markets', 60],
  [`/rwas/${ID}`, 120],
  ['/onchain/search/pools', 120],
  [`${SOLANA}/tokens/${ADDRESS}`, 60],
  [`${SOLANA}/tokens/${ADDRESS}/info`, 600],
  [`${SOLANA}/tokens/${ADDRESS}/pools`, 120],
  [`${SOLANA}/tokens/${ADDRESS}/top_holders`, 600],
  [`${SOLANA}/pools/${ADDRESS}/ohlcv/${TIMEFRAME}`, 60],
]

// Anything else is dropped, so junk parameters cannot bypass the cache and burn quota.
const PARAMS = new Set([
  'aggregate',
  'asset_class',
  'community_data',
  'currency',
  'developer_data',
  'ids',
  'include',
  'include_24hr_change',
  'limit',
  'localization',
  'network',
  'page',
  'query',
  'tickers',
  'tokens',
  'vs_currencies',
])

function json(body: string, status: number, cache?: 'HIT' | 'MISS') {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (cache) headers['x-cache'] = cache
  return new Response(body, { headers, status })
}

export async function handle(request: Request, deps: Deps): Promise<Response> {
  if (request.method !== 'GET') return json('{"error":"method not allowed"}', 405)

  const url = new URL(request.url)
  const path = url.pathname.replace(/^.*?\/cg(?=\/|$)/, '')
  const route = ROUTES.find(([pattern]) => new RegExp(`^${pattern}$`).test(path))
  if (!route) return json('{"error":"path not allowed"}', 404)

  const query = new URLSearchParams([...url.searchParams].filter(([name]) => PARAMS.has(name)))
  query.sort()
  const key = query.size ? `${path}?${query}` : path

  // A broken cache costs quota but must not break the app.
  const cached = await deps.cache.get(key).catch(() => undefined)
  if (cached && cached.expiresAt > deps.now()) return json(cached.body, 200, 'HIT')

  const upstream = await deps.fetch(`${BASE_URL}${key}`, { headers: { 'x-cg-pro-api-key': deps.apiKey } })
  const body = await upstream.text()
  if (!upstream.ok) return json(body, upstream.status)

  await deps.cache.set(key, { body, expiresAt: deps.now() + route[1] * 1000 }).catch(() => {})
  return json(body, 200, 'MISS')
}
