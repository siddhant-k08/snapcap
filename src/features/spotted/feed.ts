interface Tokenish {
  coin_id: string | null
  solana_mint: string | null
}

/** On-chain price lookups cost one call each, so only the newest few tokens get a live move. */
export const MAX_MINT_QUOTES = 12

/** One token across spots: its CoinGecko id, else its Solana mint. The same key the price cache uses. */
export const spotKey = (spot: Tokenish) => spot.coin_id ?? spot.solana_mint ?? undefined

/** What to fetch for a list of spots: coin ids for one batched CoinGecko call, mints for individual lookups. */
export function quoteTargets(spots: Tokenish[]) {
  const coinIds = new Set<string>()
  const mints = new Set<string>()
  for (const spot of spots) {
    if (spot.coin_id) coinIds.add(spot.coin_id)
    else if (spot.solana_mint && mints.size < MAX_MINT_QUOTES) mints.add(spot.solana_mint)
  }
  return { coinIds: [...coinIds].sort(), mints: [...mints] }
}
