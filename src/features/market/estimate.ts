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
