import { readToken, signToken } from '../_shared/token.ts'

export interface SpotRow {
  coin_id: string | null
  created_at: string
  image: string | null
  kind: string
  name: string
  query: string
  solana_mint: string | null
  symbol: string
  verified: true
  wallet: string
}

export interface Deps {
  insert: (rows: SpotRow[]) => Promise<void>
  key: CryptoKey
  now: () => number
}

export const MAX_SPOTS = 20
/** Spots made before a session existed wait on the phone; a day is long enough and stops a backlog flood. */
const MAX_AGE_MS = 24 * 3_600_000
const CLOCK_SKEW_MS = 5 * 60_000

const KINDS = new Set(['address', 'asset', 'name', 'ticker'])
const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const COIN = /^[a-z0-9_-]{1,100}$/

function json(body: object, status = 200) {
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' }, status })
}

const text = (value: unknown, max: number) => typeof value === 'string' && value.length >= 1 && value.length <= max

/** The same rules the scans table enforces, plus the time window. Anything else is dropped. */
function toRow(value: unknown, wallet: string, now: number): SpotRow | undefined {
  if (!value || typeof value !== 'object') return undefined
  const spot = value as Record<string, unknown>
  const at = typeof spot.at === 'string' ? Date.parse(spot.at) : NaN
  if (!(at >= now - MAX_AGE_MS && at <= now + CLOCK_SKEW_MS)) return undefined
  if (!KINDS.has(spot.kind as string) || !text(spot.query, 64) || !text(spot.symbol, 16) || !text(spot.name, 64)) {
    return undefined
  }
  const coinId = spot.coin_id ?? null
  const mint = spot.solana_mint ?? null
  const image = spot.image ?? null
  if (coinId !== null && !(typeof coinId === 'string' && COIN.test(coinId))) return undefined
  if (mint !== null && !(typeof mint === 'string' && ADDRESS.test(mint))) return undefined
  if (
    image !== null &&
    !(typeof image === 'string' && image.startsWith('https://coin-images.coingecko.com/') && image.length <= 300)
  ) {
    return undefined
  }
  return {
    coin_id: coinId as string | null,
    created_at: new Date(at).toISOString(),
    image: image as string | null,
    kind: spot.kind as string,
    name: spot.name as string,
    query: spot.query as string,
    solana_mint: mint as string | null,
    symbol: spot.symbol as string,
    verified: true,
    wallet,
  }
}

export async function handle(request: Request, deps: Deps): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'method not allowed' }, 405)
  const body = await request.json().catch(() => null)
  const now = deps.now()

  const wallet = await readToken(body?.token, now, deps.key)
  if (!wallet) return json({ error: 'session expired' }, 401)
  if (!Array.isArray(body.spots) || body.spots.length > MAX_SPOTS) return json({ error: 'invalid spots' }, 400)

  const rows = body.spots.flatMap((spot: unknown) => toRow(spot, wallet, now) ?? [])
  if (rows.length) await deps.insert(rows)
  // Using the session keeps it alive.
  return json({ inserted: rows.length, ...(await signToken(wallet, now, deps.key)) })
}
