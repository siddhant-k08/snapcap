export interface Asset {
  coinId?: string
  name: string
  solanaMint?: string
  symbol: string
}

export interface Prepared {
  amount: bigint
  assetUsd: number
  lastValidBlockHeight: bigint
  mint: string
  /** Base64 wire transaction, signed by the treasury, waiting for the buyer's signature. */
  transaction: string
}

export interface Deps {
  prepare: (asset: Asset, buyer: string, lamports: bigint) => Promise<Prepared>
  record: (value: { asset: Asset; mint: string }) => Promise<void>
}

/** A failure the buyer can understand, such as an asset with no price. Matched by name, since the bundle has its own copy. */
export class PriceError extends Error {
  override name = 'PriceError'
}

export const MIN_LAMPORTS = 1_000_000n
export const MAX_LAMPORTS = 50_000_000n
const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const ID = /^[a-z0-9_-]{1,100}$/

function json(body: object, status = 200) {
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' }, status })
}

function readAsset(value: unknown): Asset | undefined {
  if (!value || typeof value !== 'object') return undefined
  const { coinId, name, solanaMint, symbol } = value as Record<string, unknown>
  const validCoin = coinId === undefined || (typeof coinId === 'string' && ID.test(coinId))
  const validMint = solanaMint === undefined || (typeof solanaMint === 'string' && ADDRESS.test(solanaMint))
  if (!validCoin || !validMint || (!coinId && !solanaMint)) return undefined
  if (typeof name !== 'string' || typeof symbol !== 'string') return undefined
  return {
    coinId: coinId as string | undefined,
    name: name.slice(0, 64),
    solanaMint: solanaMint as string | undefined,
    symbol: symbol.slice(0, 16),
  }
}

export async function handle(request: Request, deps: Deps): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'method not allowed' }, 405)

  const body = await request.json().catch(() => null)
  const asset = readAsset(body?.asset)
  const buyer: unknown = body?.buyer
  const lamports = typeof body?.lamports === 'string' && /^\d{1,12}$/.test(body.lamports) ? BigInt(body.lamports) : 0n
  if (!asset || typeof buyer !== 'string' || !ADDRESS.test(buyer)) return json({ error: 'invalid request' }, 400)
  if (lamports < MIN_LAMPORTS || lamports > MAX_LAMPORTS) return json({ error: 'invalid amount' }, 400)

  try {
    const prepared = await deps.prepare(asset, buyer, lamports)
    await deps.record({ asset, mint: prepared.mint }).catch((error) => console.error('record failed', error))
    return json({
      amount: String(prepared.amount),
      assetUsd: prepared.assetUsd,
      decimals: 9,
      lastValidBlockHeight: String(prepared.lastValidBlockHeight),
      mint: prepared.mint,
      transaction: prepared.transaction,
    })
  } catch (error) {
    if (error instanceof Error && error.name === 'PriceError') return json({ error: error.message }, 422)
    console.error(error)
    return json({ error: 'could not prepare the purchase' }, 502)
  }
}
