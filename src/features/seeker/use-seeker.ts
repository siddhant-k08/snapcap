import { useQuery } from '@tanstack/react-query'

import { FUNCTIONS_URL } from '@/features/market/data-access/cg-get'
import type { SeekerProfile } from '@/features/seeker/who'

/** .skr names and Seeker badges for a set of wallets. Wallets that could not be checked are simply absent. */
export function useSeekerProfiles(wallets: string[]) {
  const unique = [...new Set(wallets)].sort().slice(0, 50)
  return useQuery({
    enabled: unique.length > 0,
    // Names change rarely; the function caches for an hour as well.
    gcTime: 3_600_000,
    queryFn: async () => {
      const response = await fetch(`${FUNCTIONS_URL}/seeker`, {
        body: JSON.stringify({ wallets: unique }),
        headers: { 'content-type': 'application/json' },
        method: 'POST',
      })
      if (!response.ok) throw new Error(`Seeker lookup failed: ${response.status}`)
      return ((await response.json()) as { profiles: Record<string, SeekerProfile> }).profiles
    },
    queryKey: ['seeker', unique],
    staleTime: 3_600_000,
  })
}
