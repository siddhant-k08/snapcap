/** What the buy button offers, in lamports. The buy function accepts 0.001 to 0.05 SOL. */
export const BUY_OPTIONS = [5_000_000n, 10_000_000n, 25_000_000n, 50_000_000n]
export const DEFAULT_BUY = 10_000_000n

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
