import Ionicons from '@expo/vector-icons/Ionicons'
import Constants from 'expo-constants'
import { Link } from 'expo-router'
import { Linking, View } from 'react-native'

import { AppClusterSwitcher } from '@/features/core/ui/app-cluster-switcher'
import { ShellUiThemeSwitcher } from '@/features/shell/ui/shell-ui-theme-switcher'
import { useColors } from '@/features/ui/colors'
import { Header } from '@/features/ui/header'
import { Press } from '@/features/ui/press'
import { Screen } from '@/features/ui/screen'
import { Txt } from '@/features/ui/text'
import packageJson from '../../../package.json'
import { useWallet } from '@/features/wallet/data-access/use-wallet'

function Section({ children, title }: { children: React.ReactNode; title: string }) {
  return (
    <View style={{ gap: 10 }}>
      <Txt tone="muted" variant="label">
        {title}
      </Txt>
      {children}
    </View>
  )
}

export function SettingsFeatureEntry() {
  const colors = useColors()
  const { account, disconnect } = useWallet()
  const appName = Constants.expoConfig?.name ?? 'Snapcap'

  return (
    <Screen>
      <Header title="Settings" />
      <Section title="Network">
        <AppClusterSwitcher />
        <Link asChild href="/settings/cluster">
          <Press accessibilityRole="button" style={{ alignSelf: 'flex-start' }}>
            <Txt tone="lime" variant="label">
              Edit RPC endpoints
            </Txt>
          </Press>
        </Link>
      </Section>
      <Section title="Appearance">
        <ShellUiThemeSwitcher />
      </Section>
      {account ? (
        <Section title="Wallet">
          <Press
            accessibilityRole="button"
            onPress={() => void disconnect()}
            style={{
              alignItems: 'center',
              borderColor: colors.line,
              borderRadius: 18,
              borderWidth: 1,
              flexDirection: 'row',
              gap: 12,
              padding: 14,
            }}
          >
            <Ionicons color={colors.loss} name="power" size={20} />
            <Txt tone="loss" variant="label">
              Disconnect wallet
            </Txt>
          </Press>
        </Section>
      ) : null}
      <Section title="About">
        <Txt tone="muted" variant="small">
          Market data from{' '}
          <Txt onPress={() => void Linking.openURL('https://www.coingecko.com')} tone="lime" variant="small">
            CoinGecko
          </Txt>
          , on-chain data from{' '}
          <Txt onPress={() => void Linking.openURL('https://www.geckoterminal.com')} tone="lime" variant="small">
            GeckoTerminal
          </Txt>
          . Trades settle on Solana devnet with test SOL.
        </Txt>
        <Txt tone="faint" variant="caption">{`${appName} v${packageJson.version}`}</Txt>
      </Section>
    </Screen>
  )
}
