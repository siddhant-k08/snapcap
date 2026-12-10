/** A finite number, or undefined. CoinGecko sends null for values it does not have. */
export const finite = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : undefined)

export function formatUsd(value: number | null | undefined) {
  if (finite(value) === undefined) return 'No price'
  value = value as number
  // Cheap tokens need significant digits, not two decimals.
  return value >= 1
    ? `$${value.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`
    : `$${value.toPrecision(3)}`
}

export function formatChange(value: number | null | undefined) {
  const change = finite(value)
  return change === undefined ? undefined : `${change >= 0 ? '+' : ''}${change.toFixed(1)}%`
}

/** "1 lookalike", "27 lookalikes". */
export function plural(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

/** "+$0.04 (+20.0%)": profit or loss in dollars to the cent, and as a percent of what was paid. */
export function formatPnl({ percent, usd }: { percent: number; usd: number }) {
  // Anything that rounds to zero reads as +, never as -$0.00.
  const dollarSign = usd <= -0.005 ? '-' : '+'
  const percentSign = percent <= -0.05 ? '-' : '+'
  const dollars = Math.abs(usd).toFixed(2)
  return `${dollarSign}$${dollars} (${percentSign}${Math.abs(percent).toFixed(1)}%)`
}

/** Whether to colour a P&L as a gain: the same rounding as formatPnl, so "+$0.00" is never red. */
export const pnlUp = ({ usd }: { usd: number }) => usd > -0.005
