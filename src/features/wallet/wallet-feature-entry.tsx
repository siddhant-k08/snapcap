import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
import { WalletFeatureOnboarding } from '@/features/wallet/wallet-feature-onboarding'

export function WalletFeatureEntry() {
  const wallet = useMobileWallet()
  const { account } = wallet

  return (
    <ShellUiPage contentClassName="flex-1">
      {account ? (
        <WalletFeatureConnected account={account} wallet={wallet} />
      ) : (
        <WalletFeatureOnboarding wallet={wallet} />
      )}
    </ShellUiPage>
  )
}
