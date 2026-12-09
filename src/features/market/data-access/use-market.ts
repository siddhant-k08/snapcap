import { useQuery } from '@tanstack/react-query'

import { cgGet } from '@/features/market/data-access/cg-get'
import { finite } from '@/features/scan/ui/format'
import { type Candidate, type Query, resolve } from '@/features/market/resolve'

export interface Price {
  change24h?: number
  usd?: number
}

export async function getPrice({ coinId, solanaMint }: Pick<Candidate, 'coinId' | 'solanaMint'>): Promise<Price> {
  if (coinId) {
    const result = (await cgGet(`/simple/price?ids=${coinId}&vs_currencies=usd&include_24hr_change=true`)) as Record<
      string,
      { usd?: number; usd_24h_change?: number }
    >
    return { change24h: finite(result[coinId]?.usd_24h_change), usd: finite(result[coinId]?.usd) }
  }
  const { data } = (await cgGet(`/onchain/networks/solana/tokens/${solanaMint}`)) as {
    data: { attributes: { price_usd?: string | null } }
  }
  return { usd: data.attributes.price_usd ? Number(data.attributes.price_usd) : undefined }
}

/** A token's live price and 24h change. Shared cache: the tag, the sheet and the wallet all read the same entry. */
export function usePrice(token: Pick<Candidate, 'coinId' | 'solanaMint'> | undefined) {
  return useQuery({
    enabled: !!token && !!(token.coinId || token.solanaMint),
    queryFn: () => getPrice(token!),
    queryKey: ['price', token?.coinId ?? token?.solanaMint],
    refetchInterval: 60_000,
  })
}

/** Resolves a detected thing to its best market and that market's price. */
export function useMarket({ kind, query }: Query) {
  const candidates = useQuery({
    queryFn: () => resolve({ kind, query }, cgGet),
    queryKey: ['resolve', kind, query],
    staleTime: 5 * 60_000,
  })
  const best = candidates.data?.[0]
  const price = usePrice(best)

  return {
    best,
    candidates: candidates.data,
    isError: candidates.isError,
    isPending: candidates.isPending,
    lookalikes: kind === 'ticker' && candidates.data ? Math.max(0, candidates.data.length - 1) : 0,
    price: price.data,
  }
}
