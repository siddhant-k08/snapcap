import { useQueries, useQuery } from '@tanstack/react-query'

import { cgGet } from '@/features/market/data-access/cg-get'
import { getPrice, type Price } from '@/features/market/data-access/use-market'
import { finite } from '@/features/scan/ui/format'
import { quoteTargets, spotKey } from '@/features/spotted/feed'

/** Live price and 24h move for every token in a list of spots: one batched call, plus a few on-chain lookups. */
export function useFeedQuotes(spots: { coin_id: string | null; solana_mint: string | null }[]) {
  const { coinIds, mints } = quoteTargets(spots)

  const coins = useQuery({
    enabled: coinIds.length > 0,
    queryFn: async () => {
      const result = (await cgGet(
        `/simple/price?ids=${coinIds.join(',')}&vs_currencies=usd&include_24hr_change=true`,
      )) as Record<string, { usd?: number; usd_24h_change?: number }>
      return Object.fromEntries(
        coinIds.map((id): [string, Price] => [
          id,
          { change24h: finite(result[id]?.usd_24h_change), usd: finite(result[id]?.usd) },
        ]),
      )
    },
    queryKey: ['feed-quotes', coinIds],
    refetchInterval: 60_000,
    staleTime: 30_000,
  })

  // Same cache entries as the scanner and wallet, so a token seen there costs nothing here.
  const onChain = useQueries({
    combine: (results) => Object.fromEntries(mints.map((mint, i) => [mint, results[i]?.data])) as Record<string, Price>,
    queries: mints.map((mint) => ({
      queryFn: () => getPrice({ solanaMint: mint }),
      queryKey: ['price', mint],
      refetchInterval: 60_000,
      staleTime: 30_000,
    })),
  })

  const quotes: Record<string, Price | undefined> = { ...onChain, ...coins.data }
  return (spot: { coin_id: string | null; solana_mint: string | null }) => {
    const key = spotKey(spot)
    return key ? quotes[key] : undefined
  }
}
