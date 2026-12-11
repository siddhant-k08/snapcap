import { type Asset, readAsset } from '../buy/handler.ts'

/** What the database keeps per position. Amounts and pool tokens are read from the escrows on chain. */
export interface PositionRow {
  coin_id: string | null
  id: string
  /** SOL the treasury put in the pool for this position, in lamports. */
  lamports: string
  /** The mirror token that was staked. */
  mint: string
  name: string
  solana_mint: string | null
  symbol: string
  wallet: string
}

export interface PreparedStake {
  lastValidBlockHeight: bigint
  row: PositionRow
  transaction: string
}

export interface PreparedUnstake {
  amount: bigint
  lastValidBlockHeight: bigint
  mint: string
  rewardLamports: bigint
  /** Zero means the reward is paid in SOL. */
  rewardTokens: bigint
  transaction: string
}

export interface Deps {
  /** Turns rows into live positions; rows whose escrows are not on chain are left out. */
  describe: (rows: PositionRow[]) => Promise<{ nextRewardHours: number; positions: object[] }>
  find: (id: string) => Promise<PositionRow | undefined>
  list: (wallet: string) => Promise<PositionRow[]>
  prepareStake: (asset: Asset, wallet: string, amount: bigint) => Promise<PreparedStake>
  prepareUnstake: (row: PositionRow) => Promise<PreparedUnstake>
  record: (row: PositionRow) => Promise<void>
}

const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const ID = /^[0-9a-f]{24}$/

function json(body: object, status = 200) {
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' }, status })
}

export async function handle(request: Request, deps: Deps): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'method not allowed' }, 405)
  const body = await request.json().catch(() => null)
  const wallet: unknown = body?.wallet
  if (typeof wallet !== 'string' || !ADDRESS.test(wallet)) return json({ error: 'invalid request' }, 400)

  try {
    if (body.action === 'positions') return json(await deps.describe(await deps.list(wallet)))

    if (body.action === 'stake') {
      const asset = readAsset(body.asset)
      const amount = typeof body.amount === 'string' && /^\d{1,20}$/.test(body.amount) ? BigInt(body.amount) : 0n
      if (!asset || amount <= 0n || amount >= 2n ** 64n) return json({ error: 'invalid request' }, 400)
      const { lastValidBlockHeight, row, transaction } = await deps.prepareStake(asset, wallet, amount)
      await deps.record(row)
      return json({
        lamports: row.lamports,
        lastValidBlockHeight: String(lastValidBlockHeight),
        mint: row.mint,
        positionId: row.id,
        transaction,
      })
    }

    if (body.action === 'unstake') {
      if (typeof body.positionId !== 'string' || !ID.test(body.positionId)) {
        return json({ error: 'invalid request' }, 400)
      }
      const row = await deps.find(body.positionId)
      if (!row || row.wallet !== wallet) return json({ error: 'position not found' }, 404)
      const prepared = await deps.prepareUnstake(row)
      return json({
        amount: String(prepared.amount),
        lastValidBlockHeight: String(prepared.lastValidBlockHeight),
        mint: prepared.mint,
        rewardLamports: String(prepared.rewardLamports),
        rewardTokens: String(prepared.rewardTokens),
        transaction: prepared.transaction,
      })
    }
    return json({ error: 'invalid action' }, 400)
  } catch (error) {
    // The bundled chain code has its own copy of these classes, so they are matched by name.
    if (error instanceof Error && (error.name === 'PriceError' || error.name === 'TradeError')) {
      return json({ error: error.message }, 422)
    }
    console.error(error)
    return json({ error: 'staking is not available right now' }, 502)
  }
}
