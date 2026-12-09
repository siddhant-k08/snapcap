import { useQuery } from '@tanstack/react-query'

import { cgGet } from '@/features/market/data-access/cg-get'
import type { Price } from '@/features/market/data-access/use-market'

/** SOL in USD with its 24h change, from CoinGecko, refreshed each minute (the proxy caches for the same). */
export function useSolPrice() {
  return useQuery({
    queryFn: async (): Promise<Price> => {
      const result = (await cgGet('/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true')) as {
        solana?: { usd?: number; usd_24h_change?: number }
      }
      return { change24h: result.solana?.usd_24h_change, usd: result.solana?.usd }
    },
    queryKey: ['sol-price'],
    refetchInterval: 60_000,
    staleTime: 60_000,
  })
}
