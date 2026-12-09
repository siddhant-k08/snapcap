export function formatUsd(value: number | undefined) {
  if (value === undefined) return 'No price'
  // Cheap tokens need significant digits, not two decimals.
  return value >= 1
    ? `$${value.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`
    : `$${value.toPrecision(3)}`
}

export function formatChange(value: number | undefined) {
  return value === undefined ? undefined : `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`
}

/** "1 lookalike", "27 lookalikes". */
export function plural(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}
