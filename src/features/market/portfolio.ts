import type { Candidate, Query } from './resolve.ts'

export interface MirrorMint {
  coin_id: string | null
  mint: string
  name: string
  solana_mint: string | null
  symbol: string
}

export interface Holding extends MirrorMint {
  amount: number
  /** The exact balance in base units, as a string: what a sell burns. */
  units: string
}

interface ParsedTokenAccount {
  account: { data: { parsed: { info: { mint: string; tokenAmount: { amount: string; decimals: number } } } } }
}

/** Matches the wallet's token accounts to our devnet mirrors and sums each mirror's balance. */
export function holdingsFrom(accounts: readonly ParsedTokenAccount[], mirrors: MirrorMint[]): Holding[] {
  const byMint = new Map(mirrors.map((m) => [m.mint, m]))
  const totals = new Map<string, { decimals: number; units: bigint }>()

  for (const { account } of accounts) {
    const { mint, tokenAmount } = account.data.parsed.info
    if (!byMint.has(mint) || tokenAmount.amount === '0') continue
    const units = (totals.get(mint)?.units ?? 0n) + BigInt(tokenAmount.amount)
    totals.set(mint, { decimals: tokenAmount.decimals, units })
  }
  return [...totals].map(([mint, { decimals, units }]) => ({
    ...byMint.get(mint)!,
    amount: Number(units) / 10 ** decimals,
    units: String(units),
  }))
}

/** The key a holding's live price is stored under: its CoinGecko id, else its real Solana mint. */
export const priceKey = (h: MirrorMint) => h.coin_id ?? h.solana_mint ?? ''

export function totalUsd(holdings: Holding[], prices: Record<string, number | undefined>) {
  return holdings.reduce((sum, h) => sum + h.amount * (prices[priceKey(h)] ?? 0), 0)
}

export interface ScanRow {
  coin_id: string | null
  image: string | null
  kind: Query['kind']
  name: string
  query: string
  solana_mint: string | null
  symbol: string
  wallet: string | null
}

const COINGECKO_IMAGE = 'https://coin-images.coingecko.com/'

/** What the Spotted feed stores about one scan, within the table's limits. */
export function scanRow({
  best,
  query,
  wallet,
}: {
  best: Candidate
  query: Query
  wallet: string | undefined
}): ScanRow {
  return {
    coin_id: best.coinId ?? null,
    image: best.image?.startsWith(COINGECKO_IMAGE) ? best.image : null,
    kind: query.kind,
    name: best.name.slice(0, 64),
    query: query.query.slice(0, 64),
    solana_mint: best.solanaMint ?? null,
    symbol: best.symbol.slice(0, 16),
    wallet: wallet ?? null,
  }
}

export function timeAgo(at: string, now = Date.now()) {
  const minutes = Math.floor((now - Date.parse(at)) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}h ago`
  return `${Math.floor(minutes / (24 * 60))}d ago`
}

/** How much a value moved today, given today's percentage change: 125 after +25% moved by 25. */
export function dayChangeUsd(usd: number, change24h: number | undefined) {
  return change24h === undefined ? 0 : usd - usd / (1 + change24h / 100)
}

interface Priced {
  change24h?: number
  usd?: number
}

/** The wallet hero: SOL at its live price plus every find, and how much that total moved today. */
export function walletTotal({ finds, lamports, sol }: { finds: Priced[]; lamports: bigint; sol: Priced | undefined }) {
  const solUsd = sol?.usd === undefined ? undefined : (Number(lamports) / 1e9) * sol.usd
  const findsUsd = finds.reduce((sum, find) => sum + (find.usd ?? 0), 0)
  const dayChange =
    finds.reduce((sum, find) => sum + dayChangeUsd(find.usd ?? 0, find.change24h), 0) +
    dayChangeUsd(solUsd ?? 0, sol?.change24h)
  return { dayChangeUsd: dayChange, findsUsd, solUsd, usd: (solUsd ?? 0) + findsUsd }
}
