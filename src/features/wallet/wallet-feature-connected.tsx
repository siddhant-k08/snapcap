import Ionicons from '@expo/vector-icons/Ionicons'
import type { WalletAccount } from '@/features/wallet/data-access/use-wallet'
import { Link } from 'expo-router'
import { View } from 'react-native'

import { useColors } from '@/features/ui/colors'
import { Press } from '@/features/ui/press'
import { Card } from '@/features/ui/screen'
import { Txt } from '@/features/ui/text'
import { WalletFeatureAccount } from '@/features/wallet/wallet-feature-account'
import { WalletFeatureBalance } from '@/features/wallet/wallet-feature-balance'
import { WalletFeatureHoldings } from '@/features/wallet/wallet-feature-holdings'

export function WalletFeatureConnected({ account }: { account: WalletAccount }) {
  const colors = useColors()

  return (
    <View style={{ gap: 22 }}>
      <WalletFeatureAccount account={account} />
      <WalletFeatureBalance account={account} />
      <WalletFeatureHoldings />
      <Link asChild href="./activity">
        <Press accessibilityRole="button">
          <Card>
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12 }}>
              <Ionicons color={colors.muted} name="time-outline" size={22} />
              <View style={{ flex: 1 }}>
                <Txt variant="label">Activity</Txt>
                <Txt tone="muted" variant="small">
                  Your latest transactions.
                </Txt>
              </View>
              <Ionicons color={colors.faint} name="chevron-forward" size={18} />
            </View>
          </Card>
        </Press>
      </Link>
    </View>
  )
}
