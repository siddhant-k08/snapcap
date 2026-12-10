import { getExplorerUrl } from '@wallet-ui/react-native-kit'
import * as Linking from 'expo-linking'
import { View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { Header } from '@/features/ui/header'
import { Press } from '@/features/ui/press'
import { Card, Screen } from '@/features/ui/screen'
import { Txt } from '@/features/ui/text'
import { useColors } from '@/features/ui/colors'
import { useGetTransactionSignatures } from '@/features/wallet/data-access/use-get-transaction-signatures'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { useWallet, type WalletAccount } from '@/features/wallet/data-access/use-wallet'

type WalletActivityGroup = {
  dateKey: string
  title: string
  transactions: WalletActivityTransaction[]
}

type WalletActivityTransaction = NonNullable<ReturnType<typeof useGetTransactionSignatures>['data']>[number]

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const timeFormatter = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
})

function formatDate(blockTime: WalletActivityTransaction['blockTime']) {
  if (blockTime === null) {
    return 'Unknown date'
  }

  return dateFormatter.format(new Date(Number(blockTime) * 1000))
}

function formatTime(blockTime: WalletActivityTransaction['blockTime']) {
  if (blockTime === null) {
    return 'Time unavailable'
  }

  return timeFormatter.format(new Date(Number(blockTime) * 1000))
}

function getDateKey(blockTime: WalletActivityTransaction['blockTime']) {
  if (blockTime === null) {
    return 'unknown'
  }

  return new Date(Number(blockTime) * 1000).toISOString().slice(0, 10)
}

function groupTransactionsByDate(transactions: readonly WalletActivityTransaction[]) {
  return transactions.reduce<WalletActivityGroup[]>((groups, transaction) => {
    const dateKey = getDateKey(transaction.blockTime)
    const lastGroup = groups[groups.length - 1]

    if (lastGroup?.dateKey === dateKey) {
      lastGroup.transactions.push(transaction)
      return groups
    }

    groups.push({
      dateKey,
      title: formatDate(transaction.blockTime),
      transactions: [transaction],
    })
    return groups
  }, [])
}

function getTransactionStatus(transaction: WalletActivityTransaction): {
  label: string
  tone: 'loss' | 'mint' | 'muted'
} {
  if (transaction.err) return { label: 'Failed', tone: 'loss' }
  if (transaction.confirmationStatus === 'finalized') return { label: 'Finalized', tone: 'mint' }
  return { label: transaction.confirmationStatus === 'confirmed' ? 'Confirmed' : 'Pending', tone: 'muted' }
}

export function WalletFeatureActivity() {
  const wallet = useWallet()
  const { account, connect } = wallet

  return (
    <Screen>
      <Header back subtitle="Your latest transactions." title="Activity" />
      {account ? (
        <WalletFeatureActivityList account={account} />
      ) : (
        <WalletUiConnectButton connect={connect}>Connect wallet</WalletUiConnectButton>
      )}
    </Screen>
  )
}

function WalletFeatureActivityList({ account }: { account: WalletAccount }) {
  const { cluster } = useAppCluster()
  const colors = useColors()
  const activity = useGetTransactionSignatures(account.address)
  const transactions = activity.data
  const groups = groupTransactionsByDate(transactions ?? [])
  // A failed refetch keeps the last list, so say so rather than passing it off as current.
  const isStale = transactions !== undefined && activity.isError

  if (activity.isLoading) return <Txt tone="muted">Loading activity…</Txt>
  // Without this branch a failed read falls through to the empty state and claims there is no activity.
  if (transactions === undefined) return <Txt tone="loss">Could not load activity. Go back and try again.</Txt>
  if (!groups.length) return <Txt tone="muted">No transactions yet on {cluster.label}.</Txt>

  return (
    <View style={{ gap: 20 }}>
      {isStale ? (
        <Txt tone="warn" variant="small">
          Last known activity. Refresh failed.
        </Txt>
      ) : null}
      {groups.map((group) => (
        <View key={group.dateKey} style={{ gap: 8 }}>
          <Txt tone="muted" variant="label">
            {group.title}
          </Txt>
          <Card padded={false}>
            {group.transactions.map((transaction, index) => {
              const explorerUrl = getExplorerUrl({
                network: { id: cluster.id, url: cluster.url },
                path: `/tx/${transaction.signature}`,
                provider: 'solana',
              })
              const status = getTransactionStatus(transaction)

              return (
                <Press
                  accessibilityHint="Opens this transaction in Solana Explorer."
                  accessibilityLabel={`Open transaction ${transaction.signature}`}
                  accessibilityRole="link"
                  key={transaction.signature}
                  onPress={() => void Linking.openURL(explorerUrl)}
                  scale={0.99}
                  style={{
                    alignItems: 'center',
                    borderTopColor: colors.line,
                    borderTopWidth: index === 0 ? 0 : 1,
                    flexDirection: 'row',
                    gap: 12,
                    paddingHorizontal: 18,
                    paddingVertical: 14,
                  }}
                >
                  <View style={{ backgroundColor: colors[status.tone], borderRadius: 4, height: 8, width: 8 }} />
                  <View style={{ flex: 1 }}>
                    <Txt variant="mono">{ellipsify(transaction.signature, 5)}</Txt>
                    <Txt tone="muted" variant="caption">
                      {formatTime(transaction.blockTime)}
                    </Txt>
                  </View>
                  <Txt style={{ color: colors[status.tone] }} variant="caption">
                    {status.label}
                  </Txt>
                </Press>
              )
            })}
          </Card>
        </View>
      ))}
    </View>
  )
}
