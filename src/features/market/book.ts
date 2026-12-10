/**
 * What you paid for each token, kept on the phone per wallet: units bought here and their cost in dollars. Selling
 * keeps the average cost; tokens that arrived some other way are simply not in the book, so they show no P&L.
 */
export interface Entry {
  costUsd: number
  /** Base units, as a string so they stay exact. */
  units: string
}

export type Book = Record<string, Entry>

export interface Pnl {
  /** What the counted units cost. */
  costUsd: number
  percent: number
  usd: number
}

export function recordBuy(book: Book, key: string, units: bigint, costUsd: number): Book {
  const entry = book[key]
  return {
    ...book,
    [key]: {
      costUsd: (entry?.costUsd ?? 0) + costUsd,
      units: String(BigInt(entry?.units ?? '0') + units),
    },
  }
}

export function recordSell(book: Book, key: string, units: bigint): Book {
  const entry = book[key]
  if (!entry) return book
  const held = BigInt(entry.units)
  const { [key]: _removed, ...rest } = book
  if (units >= held) return rest
  const left = held - units
  return { ...rest, [key]: { costUsd: entry.costUsd * (Number(left) / Number(held)), units: String(left) } }
}

/** P&L for the units the book knows about, capped at what the wallet still holds, at the live price. */
export function bookPnl(entry: Entry | undefined, held: bigint, priceUsd: number | undefined): Pnl | undefined {
  if (!entry || held <= 0n || priceUsd === undefined || !(priceUsd > 0)) return undefined
  const known = BigInt(entry.units)
  if (known <= 0n || !(entry.costUsd > 0)) return undefined
  const counted = held < known ? held : known
  const costUsd = entry.costUsd * (Number(counted) / Number(known))
  const usd = (Number(counted) / 1e9) * priceUsd - costUsd
  return { costUsd, percent: (usd / costUsd) * 100, usd }
}

export function totalPnl(positions: (Pnl | undefined)[]): Pnl | undefined {
  const known = positions.filter((p): p is Pnl => p !== undefined)
  if (!known.length) return undefined
  const costUsd = known.reduce((sum, p) => sum + p.costUsd, 0)
  const usd = known.reduce((sum, p) => sum + p.usd, 0)
  return { costUsd, percent: (usd / costUsd) * 100, usd }
}
