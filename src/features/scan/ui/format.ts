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
