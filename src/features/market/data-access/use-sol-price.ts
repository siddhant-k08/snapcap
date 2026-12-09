import { useQuery } from '@tanstack/react-query'

import { cgGet } from '@/features/market/data-access/cg-get'

/** SOL in USD from CoinGecko, refreshed each minute (the proxy caches for the same). */
export function useSolPrice() {
  return useQuery({
    queryFn: async () => {
      const result = (await cgGet('/simple/price?ids=solana&vs_currencies=usd')) as { solana?: { usd?: number } }
      return result.solana?.usd ?? null
    },
    queryKey: ['sol-price'],
    refetchInterval: 60_000,
    staleTime: 60_000,
  })
}
