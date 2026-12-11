/** The preset amounts the buy panel offers, in lamports. The buy function accepts 0.001 to 0.05 SOL. */
export const BUY_OPTIONS = [5_000_000n, 10_000_000n, 25_000_000n, 50_000_000n]
export const DEFAULT_BUY = 10_000_000n
export const MIN_BUY = 1_000_000n
export const MAX_BUY = 50_000_000n

/** A typed SOL amount as lamports, or why it cannot be bought. Exact: no floating point on the way. */
export function parseSolAmount(text: string): { error: string } | { lamports: bigint } {
  const value = text.trim().replace(',', '.')
  const match = /^(\d*)(?:\.(\d*))?$/.exec(value)
  if (!value || !match || (!match[1] && !match[2])) return { error: 'Enter an amount in SOL.' }
  const [, whole, fraction = ''] = match
  if (fraction.length > 9) return { error: 'Use at most 9 decimal places.' }
  if (whole.length > 3) return { error: 'The largest buy is 0.05 SOL.' }
  // parseInt, not BigInt(string): Hermes reads a zero-padded string like "020000000" differently from V8.
  const lamports = BigInt(parseInt(whole || '0', 10)) * 1_000_000_000n + BigInt(parseInt(fraction.padEnd(9, '0'), 10))
  if (lamports < MIN_BUY) return { error: 'The smallest buy is 0.001 SOL.' }
  if (lamports > MAX_BUY) return { error: 'The largest buy is 0.05 SOL.' }
  return { lamports }
}

/**
 * What a buy will mint, before the wallet is asked to sign. Mirrors the buy function's maths, with the same
 * CoinGecko prices, so the preview and the receipt agree.
 */
export function estimate({
  assetUsd,
  lamports,
  solUsd,
}: {
  assetUsd: number | undefined
  lamports: bigint
  solUsd: number | null | undefined
}) {
  if (!assetUsd || !(assetUsd > 0) || !solUsd || !(solUsd > 0)) return undefined
  const usd = (Number(lamports) / 1e9) * solUsd
  return { amount: usd / assetUsd, usd }
}

const tokenFormat = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 4 })

export function formatTokenAmount(amount: number) {
  // From a million up, whole tokens read better than four significant digits padded with zeros.
  return amount >= 1e6 ? Math.round(amount).toLocaleString('en-US') : tokenFormat.format(amount)
}

/** A share of a holding in exact base units. 100% is the whole balance, so selling everything leaves no dust. */
export function sellUnits(units: bigint, percent: 25 | 50 | 100) {
  return percent === 100 ? units : (units * BigInt(percent)) / 100n
}

/** A typed token amount (9 decimals, like every mirror) in base units, or why it cannot be sold or staked. */
export function parseTokenAmount(
  text: string,
  held: bigint,
  action: 'sell' | 'stake' = 'sell',
): { error: string } | { units: bigint } {
  const value = text.trim().replace(',', '.')
  const match = /^(\d*)(?:\.(\d*))?$/.exec(value)
  if (!value || !match || (!match[1] && !match[2])) return { error: `Enter an amount to ${action}.` }
  const [, whole, fraction = ''] = match
  if (fraction.length > 9) return { error: 'Use at most 9 decimal places.' }
  if (whole.length > 10) return { error: `You only hold ${formatTokenAmount(Number(held) / 1e9)}.` }
  // parseInt first: Hermes reads zero-padded strings differently from V8 in BigInt().
  const units = BigInt(parseInt(whole || '0', 10)) * 1_000_000_000n + BigInt(parseInt(fraction.padEnd(9, '0'), 10))
  if (units <= 0n) return { error: `Enter an amount to ${action}.` }
  if (units > held) return { error: `You only hold ${formatTokenAmount(Number(held) / 1e9)}.` }
  return { units }
}

/** What a sale pays, from the same live prices the server uses. */
export function estimateSale({
  assetUsd,
  solUsd,
  units,
}: {
  assetUsd: number | undefined
  solUsd: number | null | undefined
  units: bigint
}) {
  if (!assetUsd || !(assetUsd > 0) || !solUsd || !(solUsd > 0)) return undefined
  const usd = (Number(units) / 1e9) * assetUsd
  return { sol: usd / solUsd, usd }
}

/** The wallet's mirror of a token, matched the way mirrors are keyed: CoinGecko id first, else Solana mint. */
export function holdingFor<T extends { coin_id: string | null; solana_mint: string | null }>(
  holdings: T[],
  token: { coinId?: string; solanaMint?: string },
) {
  return holdings.find((h) =>
    token.coinId ? h.coin_id === token.coinId : !!token.solanaMint && h.solana_mint === token.solanaMint,
  )
}
