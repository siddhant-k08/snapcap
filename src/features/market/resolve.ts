export interface Query {
  /** `asset` covers brands, stocks and commodities that exist as tokenized real-world assets. */
  kind: 'address' | 'asset' | 'name' | 'ticker'
  query: string
}

export interface Candidate {
  coinId?: string
  image?: string
  issuer?: string
  name: string
  solanaMint?: string
  symbol: string
}

/** Fetches a CoinGecko path through our proxy and returns the parsed JSON. */
export type Get = (path: string) => Promise<unknown>

interface SearchCoin {
  id: string
  large?: string
  name: string
  symbol: string
}

interface OnchainToken {
  address: string
  coingecko_coin_id?: string | null
  image_url?: string | null
  name: string
  symbol: string
}

interface RwaToken {
  id: string
  issuer_details?: { name?: string }
  name: string
  platforms?: { solana?: string }
  symbol: string
}

const normalize = (symbol: string) => symbol.replace(/^\$/, '').toUpperCase()

// Drops absent fields so candidates stay comparable and small.
function candidate(value: Candidate): Candidate {
  return Object.fromEntries(Object.entries(value).filter(([, field]) => field)) as unknown as Candidate
}

const fromOnchain = (token: OnchainToken) =>
  candidate({
    coinId: token.coingecko_coin_id ?? undefined,
    image: token.image_url ?? undefined,
    name: token.name,
    solanaMint: token.address,
    symbol: normalize(token.symbol),
  })

async function searchCoins(query: string, get: Get) {
  const { coins } = (await get(`/search?query=${encodeURIComponent(query)}`)) as { coins: SearchCoin[] }
  return coins
}

// Search results carry no addresses, so look up the mint of the coin we will show first.
async function fromSearch(coins: SearchCoin[], get: Get) {
  const results = coins.map((coin) =>
    candidate({ coinId: coin.id, image: coin.large, name: coin.name, symbol: normalize(coin.symbol) }),
  )
  if (results[0]) {
    const detail = (await get(`/coins/${results[0].coinId}`)) as { platforms?: { solana?: string } }
    results[0] = candidate({ ...results[0], solanaMint: detail.platforms?.solana })
  }
  return results
}

const POOL_PAGES = [1, 2, 3]

// Ignores case, spacing and punctuation, which copies often vary.
const plain = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')

// A missing page only means fewer copies, so failures are ignored.
async function searchPoolTokens(query: string, get: Get) {
  const base = `/onchain/search/pools?query=${encodeURIComponent(query)}&network=solana&include=base_token`
  const pages = await Promise.all(
    POOL_PAGES.map(
      (page) =>
        get(page === 1 ? base : `${base}&page=${page}`).catch(() => ({})) as Promise<{
          included?: { attributes: OnchainToken }[]
        }>,
    ),
  )
  return pages.flatMap((page) => page.included ?? []).map(({ attributes }) => fromOnchain(attributes))
}

async function resolveTicker(query: string, get: Get) {
  const symbol = normalize(query)
  const [coins, bySymbol] = await Promise.all([searchCoins(symbol, get), searchPoolTokens(symbol, get)])
  const results = await fromSearch(
    coins.filter((coin) => normalize(coin.symbol) === symbol),
    get,
  )

  // Copies reuse either the ticker or the name of the best known token.
  const name = results[0] && plain(results[0].name)
  const byName = results[0] ? await searchPoolTokens(results[0].name, get) : []

  for (const token of [...bySymbol, ...byName]) {
    const isCopy = plain(token.symbol) === plain(symbol) || plain(token.name) === name
    const known = results.some((c) => c.solanaMint === token.solanaMint || (token.coinId && c.coinId === token.coinId))
    if (isCopy && !known) results.push(token)
  }
  return results
}

async function resolveName(query: string, get: Get) {
  const name = query.toLowerCase()
  const coins = await searchCoins(query, get)
  const exact = coins.filter((coin) => coin.name.toLowerCase() === name)
  return fromSearch([...exact, ...coins.filter((coin) => !exact.includes(coin))], get)
}

async function resolveAsset(query: string, get: Get) {
  const wanted = query.trim().toLowerCase()
  const list = (await get('/rwas/list')) as { id: string; name: string; symbol: string }[]
  const asset =
    list.find((a) => a.id === wanted || a.name.toLowerCase() === wanted) ??
    list.find((a) => a.symbol.toLowerCase() === wanted)
  if (!asset) return []

  const { tokens = [] } = (await get(`/rwas/${asset.id}?tokens=true`)) as { tokens?: RwaToken[] }
  return (
    tokens
      .map((token) =>
        candidate({
          coinId: token.id,
          issuer: token.issuer_details?.name,
          name: token.name,
          solanaMint: token.platforms?.solana,
          symbol: normalize(token.symbol),
        }),
      )
      // Only Solana tokens can be bought, so they lead.
      .sort((a, b) => Number(!!b.solanaMint) - Number(!!a.solanaMint))
  )
}

export async function resolve({ kind, query }: Query, get: Get): Promise<Candidate[]> {
  if (kind === 'asset') return resolveAsset(query, get)
  if (kind === 'name') return resolveName(query, get)
  if (kind === 'ticker') return resolveTicker(query, get)

  const { data } = (await get(`/onchain/networks/solana/tokens/${query}`)) as { data: { attributes: OnchainToken } }
  return [fromOnchain(data.attributes)]
}

/** A coin picked without its mint (from Search) gets the one the resolver found for the same coin. */
export function withMint(best: Candidate, candidates: Candidate[] | undefined): Candidate {
  if (best.solanaMint || !best.coinId) return best
  const solanaMint = candidates?.find((c) => c.coinId === best.coinId)?.solanaMint
  return solanaMint ? { ...best, solanaMint } : best
}
