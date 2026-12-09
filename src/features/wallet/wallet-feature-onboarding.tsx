import Ionicons from '@expo/vector-icons/Ionicons'
import type { useMobileWallet } from '@wallet-ui/react-native-kit'
import type { ComponentProps } from 'react'
import { View } from 'react-native'

import { useColors } from '@/features/ui/colors'
import { LABEL_WIDTH, ScanUiLabel } from '@/features/scan/ui/scan-ui-label'
import { Brackets } from '@/features/ui/brackets'
import { Mark } from '@/features/ui/mark'
import { Pill } from '@/features/ui/pill'
import { Reveal } from '@/features/ui/reveal'
import { Txt } from '@/features/ui/text'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { createSignInSession } from '@/features/wallet/util/create-sign-in-session'

type IconName = ComponentProps<typeof Ionicons>['name']

const STEPS: { body: string; icon: IconName; title: string }[] = [
  { body: 'A sneaker, a tweet, a ticker or a token address.', icon: 'scan-outline', title: 'Point at anything' },
  {
    body: 'Live CoinGecko prices, and which lookalikes to avoid.',
    icon: 'shield-checkmark-outline',
    title: 'See the real market',
  },
  { body: 'Buy it on Solana devnet with free test SOL.', icon: 'flash-outline', title: 'Buy in one tap' },
]

// Connects and proves ownership of the wallet in a single approval.
export function WalletFeatureOnboarding({ wallet }: { wallet: ReturnType<typeof useMobileWallet> }) {
  const { chain, identity, signIn } = wallet
  const colors = useColors()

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
    <View style={{ flex: 1, gap: 28, justifyContent: 'space-between', paddingTop: 12 }}>
      <View style={{ gap: 28 }}>
        <Reveal>
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10 }}>
            <Mark size={30} />
            <Txt variant="heading">Snapcap</Txt>
          </View>
        </Reveal>
        <Reveal index={1}>
          <View style={{ gap: 12 }}>
            <Txt style={{ fontSize: 44, lineHeight: 44 }} variant="display">
              Point at it. See its market.
            </Txt>
            <Txt tone="muted">Snapcap finds the real token behind what your camera sees, priced live by CoinGecko.</Txt>
          </View>
        </Reveal>
        <Reveal index={2}>
          {/* What the scanner does, live: a real $WIF tag with its current price. */}
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            pointerEvents="none"
            style={{ backgroundColor: colors.hero, borderRadius: 28, padding: 8 }}
          >
            <Brackets color={colors.lime} inset={4}>
              <View style={{ alignItems: 'center', height: 190, paddingTop: 26 }}>
                <Txt style={{ color: colors.onHero, fontSize: 40, lineHeight: 44 }} variant="display">
                  $WIF
                </Txt>
                <View style={{ height: 110, marginTop: 14, width: LABEL_WIDTH }}>
                  <ScanUiLabel
                    onPress={() => undefined}
                    query={{ kind: 'ticker', query: 'WIF' }}
                    x={LABEL_WIDTH / 2}
                    y={6}
                  />
                </View>
              </View>
            </Brackets>
          </View>
        </Reveal>
        <View style={{ gap: 12 }}>
          {STEPS.map((step, index) => (
            <Reveal index={index + 3} key={step.title}>
              <View style={{ alignItems: 'center', flexDirection: 'row', gap: 14 }}>
                <View
                  style={{
                    alignItems: 'center',
                    backgroundColor: colors.limeWash,
                    borderRadius: 14,
                    height: 44,
                    justifyContent: 'center',
                    width: 44,
                  }}
                >
                  <Ionicons color={colors.limeText} name={step.icon} size={22} />
                </View>
                <View style={{ flex: 1 }}>
                  <Txt variant="label">{step.title}</Txt>
                  <Txt tone="muted" variant="small">
                    {step.body}
                  </Txt>
                </View>
              </View>
            </Reveal>
          ))}
        </View>
      </View>

      <Reveal index={6}>
        <View style={{ gap: 14 }}>
          <WalletUiConnectButton connect={handleSignIn}>Connect wallet</WalletUiConnectButton>
          <Txt style={{ textAlign: 'center' }} tone="muted" variant="caption">
            Works with Seeker, Phantom, Solflare and any Solana mobile wallet.
          </Txt>
          <Pill align="center" dot tone="mint">
            Devnet. Test SOL, no real funds.
          </Pill>
        </View>
      </Reveal>
    </View>
  )
}
