import type { Holding } from './portfolio.ts'
import { formatTokenAmount } from './estimate.ts'

/** One stake as the backend reports it, read from its escrow accounts. Amounts are base units as strings. */
export interface Position {
  amount: string
  coinId: string | null
  earnedLamports: string
  /** Zero while `earnedLamports` is not means the reward will be paid in SOL. */
  earnedTokens: string
  id: string
  /** SOL value that went into the stake pool. */
  lamports: string
  mint: string
  name: string
  solanaMint: string | null
  symbol: string
}

/** A holding as the Wallet shows it: `amount` and `units` include what is staked. */
export type Find = Holding & { staked: Position[] }

export function withStaked(holdings: Holding[], positions: Position[]): Find[] {
  const rows = new Map<string, Find>(holdings.map((h) => [h.mint, { ...h, staked: [] }]))
  for (const position of positions) {
    const { coinId, mint, name, solanaMint, symbol } = position
    const row = rows.get(mint) ?? {
      amount: 0,
      coin_id: coinId,
      mint,
      name,
      solana_mint: solanaMint,
      staked: [],
      symbol,
      units: '0',
    }
    const units = BigInt(row.units) + BigInt(position.amount)
    rows.set(mint, { ...row, amount: Number(units) / 1e9, staked: [...row.staked, position], units: String(units) })
  }
  return [...rows.values()]
}

/** A token's positions, matched the way mirrors are keyed: CoinGecko id first, else Solana mint. */
export function positionsFor(positions: Position[], token: { coinId?: string; solanaMint?: string }) {
  return positions.filter((p) =>
    token.coinId ? p.coinId === token.coinId : !!token.solanaMint && p.solanaMint === token.solanaMint,
  )
}

export function earnedLabel({ earnedLamports, earnedTokens, symbol }: Position) {
  if (earnedTokens !== '0') return `+${formatTokenAmount(Number(earnedTokens) / 1e9)} ${symbol} earned`
  if (earnedLamports !== '0') return `+${formatTokenAmount(Number(earnedLamports) / 1e9)} SOL earned`
  return 'No reward yet'
}

/** Why a stake worth `sol` would be refused, matching the backend's limits. */
export function stakeError(sol: number | undefined) {
  if (sol === undefined) return undefined
  if (sol < 0.001) return 'A stake needs to be worth at least 0.001 SOL.'
  if (sol > 0.25) return 'A stake can be worth at most 0.25 SOL.'
  return undefined
}

/** What is in the wallet and not staked, in base units. */
export const walletUnits = (find: Find) =>
  find.staked.reduce((left, position) => left - BigInt(position.amount), BigInt(find.units))

/** The dollar value of everything staked, and of what it has earned. */
export function stakedValue(
  finds: Find[],
  priceOf: (find: Find) => number | undefined,
  solUsd: number | null | undefined,
) {
  let usd = 0
  let earnedUsd = 0
  for (const find of finds) {
    const price = priceOf(find) ?? 0
    for (const position of find.staked) {
      usd += (Number(position.amount) / 1e9) * price
      earnedUsd +=
        position.earnedTokens !== '0'
          ? (Number(position.earnedTokens) / 1e9) * price
          : (Number(position.earnedLamports) / 1e9) * (solUsd ?? 0)
    }
  }
  return { earnedUsd, usd }
}
