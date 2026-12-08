import type { Report } from './rank.ts'

interface Pools {
  data: { attributes: { address: string }; relationships?: { base_token?: { data?: { id?: string } } } }[]
}

/** The first (most liquid) pool that trades this token as its base, so prices are in its own terms. */
export function chartPool({ data }: Pools, mint: string) {
  return data.find((pool) => pool.relationships?.base_token?.data?.id === `solana_${mint}`)?.attributes.address
}

/** Close prices from an OHLCV response, oldest first. */
export function chartCloses(response: { data: { attributes: { ohlcv_list: number[][] } } }) {
  return response.data.attributes.ohlcv_list.map((candle) => candle[4]).reverse()
}

export function sparklinePath(values: number[], width: number, height: number) {
  if (values.length < 2) return ''
  const min = Math.min(...values)
  const range = Math.max(...values) - min
  const step = width / (values.length - 1)
  return values
    .map((value, i) => {
      const y = range ? height - ((value - min) / range) * height : height / 2
      return `${i ? 'L' : 'M'}${Math.round(i * step)} ${Math.round(y)}`
    })
    .join(' ')
}

export interface Verdict {
  label: 'Lookalike' | 'Original' | 'Unverified'
  reasons: string[]
}

export function verdict(report: Report, address: string): Verdict | undefined {
  const token = report.ranked.find((t) => t.address === address)
  if (!token) return undefined

  const reasons = [
    token.honeypot && 'Cannot be sold',
    (token.liquidityUsd ?? 0) < 2_000 && 'Low liquidity',
    (token.top10Percent ?? 0) >= 85 && 'Few wallets hold most supply',
    token.mintRevoked === false && 'More can be minted',
  ].filter((reason): reason is string => !!reason)

  const label = report.original?.address === address ? 'Original' : report.original ? 'Lookalike' : 'Unverified'
  return { label, reasons }
}

export function formatAge(createdAt: string | undefined, now = Date.now()) {
  if (!createdAt) return 'Unknown age'
  const hours = (now - Date.parse(createdAt)) / 3_600_000
  if (hours < 24) return `${Math.max(1, Math.floor(hours))}h`
  const days = hours / 24
  if (days < 30) return `${Math.floor(days)}d`
  if (days < 365) return `${Math.floor(days / 30)}mo`
  return `${Math.floor(days / 365)}y`
}

export function formatCompactUsd(value: number | undefined) {
  if (value === undefined) return 'No liquidity data'
  if (value >= 1e9) return `$${(value / 1e9).toFixed(1)}B`
  if (value >= 1e6) return `$${(value / 1e6).toFixed(1)}M`
  if (value >= 1e3) return `$${Math.round(value / 1e3)}K`
  return `$${Math.round(value)}`
}
