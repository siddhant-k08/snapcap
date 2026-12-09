import Ionicons from '@expo/vector-icons/Ionicons'
import type { Lamports } from '@solana/kit'
import { Account } from '@wallet-ui/react-native-kit'
import { View } from 'react-native'

import { useColors } from '@/features/ui/colors'
import { Press } from '@/features/ui/press'
import { useSolPrice } from '@/features/market/data-access/use-sol-price'
import { formatUsd } from '@/features/scan/ui/format'
import { Brackets } from '@/features/ui/brackets'
import { Txt } from '@/features/ui/text'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { WalletFeatureFaucet } from '@/features/wallet/wallet-feature-faucet'

export const LAMPORTS_PER_SOL = 1_000_000_000n

/** Up to four decimals, no trailing zeros: 1.2345, never 1.234500000. */
export function formatSol(lamports: Lamports) {
  const sol = Number(lamports) / Number(LAMPORTS_PER_SOL)
  return sol.toLocaleString('en-US', { maximumFractionDigits: 4, minimumFractionDigits: 0 })
}

export function WalletFeatureBalance({ account }: { account: Account }) {
  const balance = useGetBalance(account.address)
  const colors = useColors()
  const value = balance.data?.value
  const { data: solUsd } = useSolPrice()
  // A failed refetch keeps the last value, so say so rather than passing it off as current.
  const isStale = value !== undefined && balance.isError

  return (
    <View style={{ backgroundColor: colors.hero, borderRadius: 28, padding: 8 }}>
      <Brackets color={colors.lime} inset={4}>
        <View style={{ gap: 6, paddingBottom: 22, paddingHorizontal: 20, paddingTop: 18 }}>
          <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt style={{ color: colors.heroMuted }} variant="label">
              SOL balance
            </Txt>
            <Press
              accessibilityLabel="Refresh balance"
              disabled={balance.isFetching}
              hitSlop={12}
              onPress={() => void balance.refetch()}
            >
              <Ionicons
                color={colors.heroMuted}
                name={balance.isFetching ? 'sync-outline' : 'refresh-outline'}
                size={18}
              />
            </Press>
          </View>
          <View style={{ alignItems: 'baseline', flexDirection: 'row', gap: 8 }}>
            <Txt style={{ color: colors.onHero, fontSize: 44, lineHeight: 50 }} variant="monoLarge">
              {value !== undefined ? formatSol(value) : balance.isError ? 'Unavailable' : '…'}
            </Txt>
            {value !== undefined ? (
              <Txt style={{ color: colors.lime }} variant="mono">
                SOL
              </Txt>
            ) : null}
          </View>
          {value !== undefined && solUsd ? (
            <Txt style={{ color: colors.heroMuted }} variant="mono">
              {`≈ ${formatUsd((Number(value) / 1e9) * solUsd)} at CoinGecko price`}
            </Txt>
          ) : null}
          {isStale ? (
            <Txt tone="warn" variant="caption">
              Last known value. Refresh failed.
            </Txt>
          ) : balance.isError && value === undefined ? (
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
