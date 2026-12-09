import { useQuery } from '@tanstack/react-query'

import { chartCloses, chartPool } from '@/features/market/asset'
import { cgGet } from '@/features/market/data-access/cg-get'
import { rank, type Signals, toSignals } from '@/features/market/rank'
import type { Candidate, Query } from '@/features/market/resolve'

// Each token costs three lookups, so only the first few candidates are checked in depth.
export const CHECKED = 8

async function fetchSignals(mint: string): Promise<Signals> {
  const base = `/onchain/networks/solana/tokens/${mint}`
  const [token, info, pools] = await Promise.all([cgGet(base), cgGet(`${base}/info`), cgGet(`${base}/pools`)])
  return toSignals({ info, pools, token } as Parameters<typeof toSignals>[0])
}

async function fetchChart(mint: string) {
  const pools = (await cgGet(`/onchain/networks/solana/tokens/${mint}/pools`)) as Parameters<typeof chartPool>[0]
  const pool = chartPool(pools, mint)
  if (!pool) return []
  // Seven days of four-hour candles.
  const ohlcv = await cgGet(`/onchain/networks/solana/pools/${pool}/ohlcv/hour?aggregate=4&limit=42`)
  return chartCloses(ohlcv as Parameters<typeof chartCloses>[0])
}

/**
 * Seven days of closes for a token, shared by the asset sheet and the wallet rows. A token known only by its
 * CoinGecko id (older mirrors) is charted through its Solana mint, when CoinGecko lists one.
 */
export function useChart({ coinId, solanaMint }: { coinId?: string | null; solanaMint?: string | null }) {
  return useQuery({
    enabled: !!(solanaMint || coinId),
    queryFn: async () => {
      const mint =
        solanaMint ?? ((await cgGet(`/coins/${coinId}`)) as { platforms?: { solana?: string } }).platforms?.solana
      return mint ? fetchChart(mint) : []
    },
    queryKey: ['chart', solanaMint ?? coinId],
    staleTime: 5 * 60_000,
  })
}

export function useAssetDetails(query: Query, candidates: Candidate[] | undefined, best: Candidate) {
  // Tokenized assets are issued by known companies, so they are listed rather than ranked as copies.
  const mints =
    query.kind === 'asset'
      ? []
      : (candidates ?? [best]).flatMap((c) => (c.solanaMint ? [c.solanaMint] : [])).slice(0, CHECKED)

  const report = useQuery({
    enabled: mints.length > 0,
    queryFn: async () => {
      // One token failing to load should not hide the rest.
      const results = await Promise.allSettled(mints.map(fetchSignals))
      return rank(results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : [])))
    },
    queryKey: ['signals', ...mints],
    staleTime: 5 * 60_000,
  })

  const chart = useChart({ solanaMint: best.solanaMint })

  return { chart, report }
}
