import Ionicons from '@expo/vector-icons/Ionicons'
import type { Lamports } from '@solana/kit'
import type { WalletAccount } from '@/features/wallet/data-access/use-wallet'
import { View } from 'react-native'

import { bookPnl, totalPnl } from '@/features/market/book'
import { useBook } from '@/features/market/data-access/book-store'
import { useHoldingQuotes } from '@/features/market/data-access/use-holdings'
import { useFinds } from '@/features/market/data-access/use-stake'
import { useSolPrice } from '@/features/market/data-access/use-sol-price'
import { priceKey, walletTotal } from '@/features/market/portfolio'
import { formatPnl, formatUsd, plural, pnlUp } from '@/features/scan/ui/format'
import { Brackets } from '@/features/ui/brackets'
import { useColors } from '@/features/ui/colors'
import { Press } from '@/features/ui/press'
import { Txt } from '@/features/ui/text'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { WalletFeatureFaucet } from '@/features/wallet/wallet-feature-faucet'

export const LAMPORTS_PER_SOL = 1_000_000_000n

/** Up to four decimals, no trailing zeros: 1.2345, never 1.234500000. */
export function formatSol(lamports: Lamports) {
  const sol = Number(lamports) / Number(LAMPORTS_PER_SOL)
  return sol.toLocaleString('en-US', { maximumFractionDigits: 4, minimumFractionDigits: 0 })
}

// To the cent: a day's move reads as money, not as a price.
const signedUsd = (value: number) => `${value >= 0 ? '+' : '-'}$${Math.abs(value).toFixed(2)}`

/** The wallet hero: everything you hold in dollars, what it did today, then SOL and finds side by side. */
export function WalletFeatureBalance({ account }: { account: WalletAccount }) {
  const balance = useGetBalance(account.address)
  const sol = useSolPrice()
  // Staked tokens are still yours, so they count in the total and in P&L.
  const { finds: owned, holdings, positions } = useFinds()
  const quotes = useHoldingQuotes(owned)
  const book = useBook()
  const colors = useColors()
  const lamports = balance.data?.value
  // A failed refetch keeps the last value, so say so rather than passing it off as current.
  const isStale = lamports !== undefined && balance.isError

  const finds = owned.map((h) => {
    const quote = quotes[priceKey(h)]
    const usd = quote?.usd ?? holdings.data?.prices[priceKey(h)]
    return { change24h: quote?.change24h, usd: usd === undefined ? undefined : usd * h.amount }
  })
  const total = lamports === undefined ? undefined : walletTotal({ finds, lamports, sol: sol.data })
  const findCount = owned.length
  const day = total && Math.abs(total.dayChangeUsd) >= 0.005 ? total.dayChangeUsd : undefined
  // Only finds bought on this phone have a known cost, so only they count.
  const pnl = totalPnl(
    owned.map((h) =>
      bookPnl(book[priceKey(h)], BigInt(h.units), quotes[priceKey(h)]?.usd ?? holdings.data?.prices[priceKey(h)]),
    ),
  )

  return (
    <View style={{ backgroundColor: colors.hero, borderRadius: 28, padding: 8 }}>
      <Brackets color={colors.lime} inset={4}>
        <View style={{ gap: 4, paddingBottom: 20, paddingHorizontal: 20, paddingTop: 18 }}>
          <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt style={{ color: colors.heroMuted }} variant="label">
              Total value
            </Txt>
            <Press
              accessibilityLabel="Refresh balance"
              disabled={balance.isFetching}
              hitSlop={12}
              onPress={() => {
                void balance.refetch()
                void holdings.refetch()
                void positions.refetch()
                void sol.refetch()
              }}
            >
              <Ionicons
                color={colors.heroMuted}
                name={balance.isFetching ? 'sync-outline' : 'refresh-outline'}
                size={18}
              />
            </Press>
          </View>
          <Txt style={{ color: colors.onHero, fontSize: 44, lineHeight: 50 }} variant="monoLarge">
            {total && sol.data?.usd !== undefined
              ? formatUsd(total.usd)
              : lamports !== undefined
                ? `${formatSol(lamports)} SOL`
                : balance.isError
                  ? 'Unavailable'
                  : '…'}
          </Txt>
          {day !== undefined ? (
            <Txt style={{ color: day >= 0 ? colors.lime : '#FF8A80' }} variant="mono">
              {`${signedUsd(day)} today`}
            </Txt>
          ) : null}
          {pnl ? (
            <Txt style={{ color: pnlUp(pnl) ? colors.lime : '#FF8A80' }} variant="mono">
              {`${formatPnl(pnl)} on your finds`}
            </Txt>
          ) : null}

          {lamports !== undefined ? (
            <View
              style={{
                borderTopColor: 'rgba(238,244,232,0.12)',
                borderTopWidth: 1,
                flexDirection: 'row',
                gap: 16,
                marginTop: 12,
                paddingTop: 12,
              }}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Txt style={{ color: colors.heroMuted }} variant="caption">
                  SOL
                </Txt>
                <Txt style={{ color: colors.onHero }} variant="mono">
                  {formatSol(lamports)}
                </Txt>
                {total?.solUsd !== undefined ? (
                  <Txt style={{ color: colors.heroMuted, fontSize: 12 }} variant="mono">
                    {formatUsd(total.solUsd)}
                  </Txt>
                ) : null}
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt style={{ color: colors.heroMuted }} variant="caption">
                  Finds
                </Txt>
                <Txt style={{ color: colors.onHero }} variant="mono">
                  {formatUsd(total?.findsUsd ?? 0)}
                </Txt>
                <Txt style={{ color: colors.heroMuted, fontSize: 12 }} variant="mono">
                  {findCount ? plural(findCount, 'token') : 'None yet'}
                </Txt>
              </View>
            </View>
          ) : null}

          {isStale ? (
            <Txt tone="warn" variant="caption">
              Last known value. Refresh failed.
            </Txt>
          ) : balance.isError && lamports === undefined ? (
            <Txt tone="loss" variant="small">
              Could not load your balance. Pull down to try again.
            </Txt>
          ) : null}
          <WalletFeatureFaucet account={account} />
        </View>
      </Brackets>
    </View>
  )
}
