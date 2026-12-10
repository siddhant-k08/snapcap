import type { Candidate, Query } from '@/features/market/resolve'

/** One line in the Search tab: what to show, and what the sheet should resolve when it opens. */
export interface SearchRow {
  best: Candidate
  change24h?: number
  key: string
  name: string
  open: Query
  symbol: string
  usd?: number
}

const COINS = 6
const TOKENS = 6
const STOCKS = 4
const RECENT = 8

// A Solana mint is 32 to 44 base58 characters.
const MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

/** Nothing until two characters, then either a pasted mint or text to look up. */
export function searchKind(text: string): 'address' | 'text' | undefined {
  const value = text.trim()
  if (value.length < 2) return undefined
  return MINT.test(value) ? 'address' : 'text'
}

const normalize = (symbol: string) => symbol.replace(/^\$/, '').toUpperCase()

const num = (value: unknown) => {
  const n = typeof value === 'string' ? Number(value) : value
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined
}

// Leaves out empty fields so rows stay small and compare cleanly.
function clean<T extends object>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).filter(([, field]) => field !== undefined && field !== null && field !== ''),
  ) as T
}

function row(value: SearchRow): SearchRow {
  return clean({ ...value, best: clean(value.best) })
}

interface SearchCoin {
  id: string
  large?: string
  name: string
  symbol: string
}

const coinRow = (coin: SearchCoin, price?: { change24h?: number; usd?: number }) =>
  row({
    best: { coinId: coin.id, image: coin.large, name: coin.name, symbol: normalize(coin.symbol) },
    change24h: price?.change24h,
    key: `coin:${coin.id}`,
    name: coin.name,
    open: { kind: 'name', query: coin.name },
    symbol: normalize(coin.symbol),
    usd: price?.usd,
  })

/** CoinGecko's /search coins. Opening one resolves it by name, like a word the camera read. */
export const coinRows = (coins: SearchCoin[]) => coins.slice(0, COINS).map((coin) => coinRow(coin))

interface PoolResponse {
  data?: {
    attributes: { base_token_price_usd?: string | null; price_change_percentage?: { h24?: string | null } }
    relationships?: { base_token?: { data?: { id?: string } } }
  }[]
  included?: {
    attributes: {
      address: string
      coingecko_coin_id?: string | null
      image_url?: string | null
      name: string
      symbol: string
    }
    id: string
  }[]
}

/**
 * Solana tokens from a pool list, one row per mint, priced from the first pool that trades it.
 * Tokens CoinGecko already lists as a coin in `known` are left to the coin group.
 */
export function poolRows(response: PoolResponse, known: Set<string> = new Set()) {
  const tokens = new Map((response.included ?? []).map((token) => [token.id, token.attributes]))
  const seen = new Set<string>()
  const rows: SearchRow[] = []
  for (const pool of response.data ?? []) {
    const token = tokens.get(pool.relationships?.base_token?.data?.id ?? '')
    if (!token || seen.has(token.address)) continue
    seen.add(token.address)
    if (token.coingecko_coin_id && known.has(token.coingecko_coin_id)) continue
    rows.push(
      row({
        best: {
          coinId: token.coingecko_coin_id ?? undefined,
          image: token.image_url ?? undefined,
          name: token.name,
          solanaMint: token.address,
          symbol: normalize(token.symbol),
        },
        change24h: num(pool.attributes.price_change_percentage?.h24),
        key: `mint:${token.address}`,
        name: token.name,
        open: { kind: 'address', query: token.address },
        symbol: normalize(token.symbol),
        usd: num(pool.attributes.base_token_price_usd),
      }),
    )
    if (rows.length === TOKENS) break
  }
  return rows
}

/** Tokenized stocks and commodities whose name or ticker contains the text. */
export function stockRows(list: { id: string; name: string; symbol: string }[], text: string) {
  const wanted = text.trim().toLowerCase()
  return list
    .filter((asset) => asset.name.toLowerCase().includes(wanted) || asset.symbol.toLowerCase().includes(wanted))
    .slice(0, STOCKS)
    .map((asset) =>
      row({
        best: { name: asset.name, symbol: normalize(asset.symbol) },
        key: `asset:${asset.id}`,
        name: asset.name,
        open: { kind: 'asset', query: asset.id },
        symbol: normalize(asset.symbol),
      }),
    )
}

interface TrendingResponse {
  coins?: {
    item: SearchCoin & { data?: { price?: number; price_change_percentage_24h?: Record<string, number> } }
  }[]
}

/** CoinGecko's trending coins, which come with a price already. */
export const trendingCoins = (response: TrendingResponse) =>
  (response.coins ?? []).map(({ item }) =>
    coinRow(item, { change24h: num(item.data?.price_change_percentage_24h?.usd), usd: num(item.data?.price) }),
  )

/** Newest first, no repeats, eight at most. */
export function addRecent(recent: SearchRow[], opened: SearchRow) {
  return [opened, ...recent.filter((r) => r.key !== opened.key)].slice(0, RECENT)
}
