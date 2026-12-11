import Ionicons from '@expo/vector-icons/Ionicons'
import { SeekerConnectButton, SeekerConnectError } from '@solana-mobile/seeker-connect-react-native'
import { type ComponentProps, useState } from 'react'
import { View } from 'react-native'

import { useColors } from '@/features/ui/colors'
import { useTrendingCoins } from '@/features/search/use-search'
import { formatChange, formatUsd } from '@/features/scan/ui/format'
import { Mark } from '@/features/ui/mark'
import { Reveal } from '@/features/ui/reveal'
import { Txt } from '@/features/ui/text'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { signInAndVerify } from '@/features/session/session-api'
import { type useWallet, useSeekerOffered } from '@/features/wallet/data-access/use-wallet'
import { useTheme } from '@/features/shell/data-access/use-theme'

type IconName = ComponentProps<typeof Ionicons>['name']

const FEATURES: { icon: IconName; label: string }[] = [
  { icon: 'scan-outline', label: 'Scan anything' },
  { icon: 'shield-outline', label: 'Skip the copies' },
  { icon: 'flash-outline', label: 'Buy and stake' },
]

/** What is moving right now, so the first screen already shows real prices. */
function Trending() {
  const colors = useColors()
  const rows = useTrendingCoins().data?.slice(0, 4)
  if (!rows?.length) return null
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: 16, paddingHorizontal: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 6, paddingTop: 12 }}>
        <Txt tone="muted" variant="caption">
          Trending on CoinGecko
        </Txt>
        <Txt tone="muted" variant="caption">
          24h
        </Txt>
      </View>
      {rows.map((row) => (
        <View
          accessible
          key={row.key}
          style={{
            alignItems: 'center',
            borderTopColor: colors.line,
            borderTopWidth: 1,
            flexDirection: 'row',
            gap: 10,
            height: 48,
          }}
        >
          <Txt numberOfLines={1} style={{ flex: 1 }} variant="label">
            {row.name}
            <Txt tone="muted" variant="small">{`  ${row.symbol}`}</Txt>
          </Txt>
          <Txt variant="mono">{formatUsd(row.usd)}</Txt>
          <Txt
            style={{ textAlign: 'right', width: 68 }}
            tone={(row.change24h ?? 0) >= 0 ? 'gain' : 'loss'}
            variant="mono"
          >
            {formatChange(row.change24h) ?? ''}
          </Txt>
        </View>
      ))}
    </View>
  )
}

// Connects and proves ownership of the wallet in a single approval.
export function WalletFeatureOnboarding({ wallet }: { wallet: ReturnType<typeof useWallet> }) {
  const { signIn, signInWithSeeker } = wallet
  const colors = useColors()
  const { isDark } = useTheme()
  const seeker = useSeekerOffered()
  const [seekerBusy, setSeekerBusy] = useState(false)

  // One approval connects the wallet and verifies it, so spots post as this wallet from the start.
  async function handleSignIn() {
    await signInAndVerify(signIn)
  }

  // On a Seeker, its own wallet signs in directly, no wallet picker. Seeker Connect draws its own progress and error
  // dialogs, and closing them is a normal outcome, so its errors need nothing more here.
  async function handleSeeker() {
    setSeekerBusy(true)
    try {
      await signInAndVerify(signInWithSeeker)
    } catch (error) {
      if (!(error instanceof SeekerConnectError)) console.warn('Seeker sign-in failed', error)
    } finally {
      setSeekerBusy(false)
    }
  }

  return (
    <View style={{ gap: 14, paddingTop: 4 }}>
      <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', height: 44 }}>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10 }}>
          <Mark size={28} />
          <Txt variant="heading">Snapcap</Txt>
        </View>
        <Txt tone="muted" variant="caption">
          Devnet
        </Txt>
      </View>

      {/* Connecting is the first thing on the screen. */}
      {seeker ? (
        <SeekerConnectButton
          enabled={!seekerBusy}
          onPress={() => void handleSeeker()}
          style={{ height: 56 }}
          theme={isDark ? 'dark' : 'light'}
          variant="sign-in"
        />
      ) : null}
      <WalletUiConnectButton connect={handleSignIn}>
        {seeker ? 'Use another wallet' : 'Connect wallet'}
      </WalletUiConnectButton>
      <Txt style={{ marginTop: -6, textAlign: 'center' }} tone="muted" variant="caption">
        Seeker, Phantom, Solflare or any Solana mobile wallet.
      </Txt>

      <Reveal>
        <Txt style={{ marginTop: 10 }} variant="display">
          The market behind anything you point your camera at.
        </Txt>
      </Reveal>
      <Reveal index={1}>
        <Trending />
      </Reveal>
      <Reveal index={2}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {FEATURES.map((feature) => (
            <View
              key={feature.label}
              style={{ backgroundColor: colors.surface, borderRadius: 14, flex: 1, gap: 6, padding: 12 }}
            >
              <Ionicons color={colors.ink} name={feature.icon} size={20} />
              <Txt style={{ lineHeight: 18 }} variant="label">
                {feature.label}
              </Txt>
            </View>
          ))}
        </View>
      </Reveal>
      <Txt style={{ textAlign: 'center' }} tone="muted" variant="caption">
        Test SOL, no real funds. What you spot is public, shown with your wallet address.
      </Txt>
    </View>
  )
}
