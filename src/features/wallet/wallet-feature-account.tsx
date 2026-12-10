import type { WalletAccount } from '@/features/wallet/data-access/use-wallet'
import { useState } from 'react'
import { View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { ProfileSheet } from '@/features/friends/ui/profile-sheet'
import type { Selection } from '@/features/scan/ui/scan-ui-label'
import { ScanUiSheet } from '@/features/scan/ui/scan-ui-sheet'
import { Pill } from '@/features/ui/pill'
import { Press } from '@/features/ui/press'
import { Txt } from '@/features/ui/text'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'

const short = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`
const title = (label: string) => label.charAt(0).toUpperCase() + label.slice(1)

/** Who is signed in: their .skr name when they have one, always the short address beside it. */
export function WalletFeatureAccount({ account }: { account: WalletAccount }) {
  const { cluster } = useAppCluster()
  const { data: skrDomain } = useGetPrimarySkrDomain(account.address)
  const { data: isSeekerVerified } = useHasSeekerGenesisToken(account.address)
  const [open, setOpen] = useState(false)
  const [selection, setSelection] = useState<Selection>()

  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12, justifyContent: 'space-between' }}>
      <Press
        accessibilityHint="Opens your profile"
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        scale={0.98}
        style={{ flex: 1, gap: 2 }}
      >
        <Txt numberOfLines={1} variant="title">
          {skrDomain ?? short(account.address)}
        </Txt>
        <Txt tone="muted" variant="small">
          {skrDomain
            ? `${short(account.address)} in ${title(account.label ?? 'your wallet')}`
            : `Connected with ${title(account.label ?? 'your wallet')}`}
        </Txt>
      </Press>
      <View style={{ alignItems: 'flex-end', gap: 6 }}>
        <Pill dot tone={cluster.id === 'solana:mainnet' ? 'warn' : 'mint'}>
          {cluster.label}
        </Pill>
        {isSeekerVerified ? <Pill tone="lime">Seeker</Pill> : null}
      </View>
      {open ? (
        <ProfileSheet
          onClose={() => setOpen(false)}
          onSelect={(next) => {
            setOpen(false)
            setSelection(next)
          }}
          wallet={account.address}
        />
      ) : null}
      {selection ? <ScanUiSheet onClose={() => setSelection(undefined)} record={false} selection={selection} /> : null}
    </View>
  )
}
