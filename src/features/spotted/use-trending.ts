import { useQuery } from '@tanstack/react-query'

import { rest } from '@/features/market/data-access/supabase-rest'
import type { Scan } from '@/features/market/data-access/use-spotted'

export interface Trending extends Scan {
  /** Different verified wallets that spotted it in the last 24 hours. */
  spotters: number
}

export function useTrending() {
  return useQuery({
    queryFn: () => rest<Trending[]>('trending_24h?select=*'),
    queryKey: ['trending'],
    refetchInterval: 60_000,
  })
}
