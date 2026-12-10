import { useQueries, useQuery } from '@tanstack/react-query'
import { TOKEN_PROGRAM_ADDRESS } from '@solana-program/token'

import { cgGet } from '@/features/market/data-access/cg-get'
import { getPrice, type Price } from '@/features/market/data-access/use-market'
import { rest } from '@/features/market/data-access/supabase-rest'
import { type Holding, holdingsFrom, type MirrorMint, priceKey, totalUsd } from '@/features/market/portfolio'
import { useWallet } from '@/features/wallet/data-access/use-wallet'

async function livePrices(holdings: MirrorMint[]) {
  const prices: Record<string, number | undefined> = {}
  const coinIds = holdings.flatMap((h) => (h.coin_id ? [h.coin_id] : []))
  if (coinIds.length) {
    const result = (await cgGet(`/simple/price?ids=${coinIds.join(',')}&vs_currencies=usd`)) as Record<
      string,
      { usd?: number }
    >
    for (const id of coinIds) prices[id] = result[id]?.usd
  }
  await Promise.all(
    holdings
      .filter((h) => !h.coin_id && h.solana_mint)
      .map(async (h) => {
        const { data } = (await cgGet(`/onchain/networks/solana/tokens/${h.solana_mint}`)) as {
          data: { attributes: { price_usd?: string | null } }
        }
        prices[priceKey(h)] = data.attributes.price_usd ? Number(data.attributes.price_usd) : undefined
      }),
  )
  return prices
}

/** The wallet's devnet mirror tokens, valued at the real assets' live CoinGecko prices. */
export function useHoldings() {
  const { account, chain, client } = useWallet()

  return useQuery({
    enabled: !!account,
    queryFn: async () => {
      const { value: accounts } = await client.rpc
        .getTokenAccountsByOwner(account!.address, { programId: TOKEN_PROGRAM_ADDRESS }, { encoding: 'jsonParsed' })
        .send()
      const mints = accounts.map((a) => a.account.data.parsed.info.mint)
      if (!mints.length) return { holdings: [], prices: {}, total: 0 }

      const mirrors = await rest<MirrorMint[]>(
        `mirror_mints?select=mint,coin_id,solana_mint,symbol,name&mint=in.(${mints.join(',')})`,
      )
      const holdings = holdingsFrom(accounts, mirrors)
      const prices = await livePrices(holdings)
      return { holdings, prices, total: totalUsd(holdings, prices) }
    },
    queryKey: ['holdings', chain, account?.address],
    refetchInterval: 60_000,
  })
}

/** Each holding's price and 24h change, from the same cache entries the scanner and sheet use. */
export function useHoldingQuotes(holdings: Holding[]) {
  return useQueries({
    combine: (results) =>
      Object.fromEntries(holdings.map((h, i) => [priceKey(h), results[i]?.data])) as Record<string, Price | undefined>,
    queries: holdings.map((h) => ({
      enabled: !!priceKey(h),
      queryFn: () => getPrice({ coinId: h.coin_id ?? undefined, solanaMint: h.solana_mint ?? undefined }),
      queryKey: ['price', priceKey(h)],
      refetchInterval: 60_000,
    })),
  })
}
