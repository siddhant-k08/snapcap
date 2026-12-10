import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { Screen } from '@/features/ui/screen'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
import { WalletFeatureOnboarding } from '@/features/wallet/wallet-feature-onboarding'
import { useWallet } from '@/features/wallet/data-access/use-wallet'

export function WalletFeatureEntry() {
  const wallet = useWallet()
  const { account } = wallet
  const queryClient = useQueryClient()
  const [refreshing, setRefreshing] = useState(false)

  return (
    <Screen
      onRefresh={
        account
          ? () => {
              setRefreshing(true)
              void queryClient.invalidateQueries().finally(() => setRefreshing(false))
            }
          : undefined
      }
      refreshing={refreshing}
    >
      {account ? <WalletFeatureConnected account={account} /> : <WalletFeatureOnboarding wallet={wallet} />}
    </Screen>
  )
}
