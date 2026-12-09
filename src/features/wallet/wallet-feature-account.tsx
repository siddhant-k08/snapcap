import { Account } from '@wallet-ui/react-native-kit'
import { View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { Pill } from '@/features/ui/pill'
import { Txt } from '@/features/ui/text'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'

const short = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`
const title = (label: string) => label.charAt(0).toUpperCase() + label.slice(1)

/** Who is signed in: their .skr name when they have one, always the short address beside it. */
export function WalletFeatureAccount({ account }: { account: Account }) {
  const { cluster } = useAppCluster()
  const { data: skrDomain } = useGetPrimarySkrDomain(account.address)
  const { data: isSeekerVerified } = useHasSeekerGenesisToken(account.address)

  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12, justifyContent: 'space-between' }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt numberOfLines={1} variant="title">
          {skrDomain ?? short(account.address)}
        </Txt>
        <Txt tone="muted" variant="small">
          {skrDomain
            ? `${short(account.address)} in ${title(account.label ?? 'your wallet')}`
            : `Connected with ${title(account.label ?? 'your wallet')}`}
        </Txt>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 6 }}>
        <Pill dot tone={cluster.id === 'solana:mainnet' ? 'warn' : 'mint'}>
          {cluster.label}
        </Pill>
        {isSeekerVerified ? <Pill tone="lime">Seeker</Pill> : null}
      </View>
    </View>
  )
}
