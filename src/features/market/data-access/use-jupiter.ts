import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { cgGet } from '@/features/market/data-access/cg-get'
import { quoteUrl, readQuote } from '@/features/market/jupiter'

/**
 * What the same SOL buys on mainnet through Jupiter, for comparison with the devnet mirror. Read only. Any failure
 * (no route, Jupiter down, unknown decimals) resolves to no quote, so the line simply stays hidden.
 */
export function useJupiterQuote(mint: string | undefined, lamports: bigint | undefined) {
  return useQuery({
    enabled: !!mint && lamports !== undefined,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      // Usually already cached by the trust check and stats.
      const [token, response] = await Promise.all([
        cgGet(`/onchain/networks/solana/tokens/${mint}`).catch(() => undefined) as Promise<
          { data?: { attributes?: { decimals?: number } } } | undefined
        >,
        fetch(quoteUrl(mint!, lamports!)).then((r) => (r.ok ? r.json() : {})),
      ])
      return readQuote(response, token?.data?.attributes?.decimals) ?? null
    },
    queryKey: ['jupiter', mint, String(lamports)],
    retry: false,
    staleTime: 30_000,
  })
}
