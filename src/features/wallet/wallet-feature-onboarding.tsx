import type { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Text, View } from 'react-native'

import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { createSignInSession } from '@/features/wallet/util/create-sign-in-session'

// Connects and proves ownership of the wallet in a single approval.
export function WalletFeatureOnboarding({ wallet }: { wallet: ReturnType<typeof useMobileWallet> }) {
  const { chain, identity, signIn } = wallet

  async function handleSignIn() {
    const { issuedAt, nonce } = createSignInSession()

    await signIn({
      chainId: chain,
      domain: 'snapcap',
      issuedAt: issuedAt.toISOString(),
      nonce,
      statement: 'Sign in to Snapcap. Devnet only, no real funds.',
      uri: identity.uri,
    })
  }

  return (
    <View className="flex-1 justify-between gap-8 pb-4 pt-12">
      <View className="gap-4">
        <Text style={{ fontSize: 36, lineHeight: 42 }} className="font-bold text-neutral-900 dark:text-neutral-50">
          Snap anything, see its market.
        </Text>
        <Text className="text-lg leading-7 text-neutral-600 dark:text-neutral-400">
          Sign in with your Solana wallet to start. Prices are real, trades settle on devnet with test SOL.
        </Text>
      </View>
      <WalletUiConnectButton connect={handleSignIn} size="lg">
        Sign in with Solana
      </WalletUiConnectButton>
    </View>
  )
}
