import type { Lamports } from '@solana/kit'
import type { WalletAccount } from '@/features/wallet/data-access/use-wallet'
import { View } from 'react-native'

import { bookPnl, totalPnl } from '@/features/market/book'
import { useBook } from '@/features/market/data-access/book-store'
import { useHoldingQuotes } from '@/features/market/data-access/use-holdings'
import { useSolPrice } from '@/features/market/data-access/use-sol-price'
import { useFinds } from '@/features/market/data-access/use-stake'
import { priceKey, walletTotal } from '@/features/market/portfolio'
import { stakedValue } from '@/features/market/stake'
import { formatUsd, plural, pnlUp } from '@/features/scan/ui/format'
import { useColors } from '@/features/ui/colors'
import { Txt } from '@/features/ui/text'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { WalletFeatureFaucet } from '@/features/wallet/wallet-feature-faucet'

export const LAMPORTS_PER_SOL = 1_000_000_000n

/** Up to four decimals, no trailing zeros: 1.2345, never 1.234500000. */
export function formatSol(lamports: Lamports) {
  const sol = Number(lamports) / Number(LAMPORTS_PER_SOL)
  return sol.toLocaleString('en-US', { maximumFractionDigits: 4, minimumFractionDigits: 0 })
}

// To the cent, with an arrow so the direction does not rest on colour alone. A move that rounds to zero reads as up,
// the same rule the colour follows, so there is never a green "▼ $0.00".
const moved = (value: number) => `${pnlUp({ usd: value }) ? '▲' : '▼'} $${Math.abs(value).toFixed(2)}`

function Tile({ label, note, value }: { label: string; note: string; value: string }) {
  const colors = useColors()
  return (
    <View accessible style={{ backgroundColor: colors.surface, borderRadius: 12, flex: 1, padding: 12 }}>
      <Txt tone="muted" variant="caption">
        {label}
      </Txt>
      <Txt numberOfLines={1} style={{ fontSize: 16 }} variant="label">
        {value}
      </Txt>
      <Txt numberOfLines={1} tone="muted" variant="caption">
        {note}
      </Txt>
    </View>
  )
}

/** The total in dollars with what it did today, then SOL, finds and stakes side by side. */
export function WalletFeatureBalance({ account }: { account: WalletAccount }) {
  const balance = useGetBalance(account.address)
  const sol = useSolPrice()
  // Staked tokens are still yours, so they count in the total and in P&L.
  const { finds: owned, holdings, positions } = useFinds()
  const quotes = useHoldingQuotes(owned)
  const book = useBook()
  const lamports = balance.data?.value
  // A failed refetch keeps the last value, so say so rather than passing it off as current.
  const isStale = lamports !== undefined && balance.isError
  const priceOf = (key: string) => quotes[key]?.usd ?? holdings.data?.prices[key]

  const finds = owned.map((h) => {
    const usd = priceOf(priceKey(h))
    return { change24h: quotes[priceKey(h)]?.change24h, usd: usd === undefined ? undefined : usd * h.amount }
  })
  const total = lamports === undefined ? undefined : walletTotal({ finds, lamports, sol: sol.data })
  const day = total && Math.abs(total.dayChangeUsd) >= 0.005 ? total.dayChangeUsd : undefined
  // Only finds bought on this phone have a known cost, so only they count.
  const pnl = totalPnl(owned.map((h) => bookPnl(book[priceKey(h)], BigInt(h.units), priceOf(priceKey(h)))))
  const staked = stakedValue(owned, (h) => priceOf(priceKey(h)), sol.data?.usd)

  return (
    <View style={{ gap: 12 }}>
      <View style={{ alignItems: 'flex-end', flexDirection: 'row', gap: 10, justifyContent: 'space-between' }}>
        <View style={{ flexShrink: 1 }}>
          <Txt tone="muted" variant="small">
            Total value
          </Txt>
          <Txt adjustsFontSizeToFit numberOfLines={1} variant="monoLarge">
            {total && sol.data?.usd !== undefined
              ? formatUsd(total.usd)
              : lamports !== undefined
                ? `${formatSol(lamports)} SOL`
                : balance.isError
                  ? 'Unavailable'
                  : '…'}
          </Txt>
        </View>
        <View style={{ alignItems: 'flex-end', paddingBottom: 8 }}>
          {day !== undefined ? (
            <Txt tone={pnlUp({ usd: day }) ? 'gain' : 'loss'} variant="mono">{`${moved(day)} today`}</Txt>
          ) : null}
          {pnl ? (
            <Txt tone={pnlUp(pnl) ? 'gain' : 'loss'} variant="mono">{`${moved(pnl.usd)} since bought`}</Txt>
          ) : null}
        </View>
      </View>

      {lamports !== undefined ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Tile
            label="SOL"
            note={total?.solUsd === undefined ? ' ' : formatUsd(total.solUsd)}
            value={formatSol(lamports)}
          />
          <Tile
            label="Finds"
            note={owned.length ? plural(owned.length, 'token') : 'None yet'}
            value={formatUsd(Math.max(0, (total?.findsUsd ?? 0) - staked.usd))}
          />
          <Tile
            label="Staked"
            note={
              positions.data?.positions.length
                ? staked.earnedUsd > 0
                  ? `+${formatUsd(staked.earnedUsd)}`
                  : 'No reward yet'
                : 'Nothing yet'
            }
            value={formatUsd(staked.usd)}
          />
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
  )
}
