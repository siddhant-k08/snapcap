import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'

import { bookPnl } from '@/features/market/book'
import { useBook } from '@/features/market/data-access/book-store'
import { useHoldingQuotes } from '@/features/market/data-access/use-holdings'
import { useFinds, useUnstake } from '@/features/market/data-access/use-stake'
import { formatTokenAmount } from '@/features/market/estimate'
import { type Holding, priceKey } from '@/features/market/portfolio'
import { earnedLabel, type Find, walletUnits } from '@/features/market/stake'
import { formatChange, formatPnl, formatUsd } from '@/features/scan/ui/format'
import type { Selection } from '@/features/scan/ui/scan-ui-label'
import { ScanUiSheet } from '@/features/scan/ui/scan-ui-sheet'
import { UnstakeResult } from '@/features/scan/ui/scan-ui-staked'
import { Button } from '@/features/ui/button'
import { useColors } from '@/features/ui/colors'
import { Press } from '@/features/ui/press'
import { Txt } from '@/features/ui/text'

const COLUMNS = { change: 64, value: 92 }

/** One line of the table: what it is, what it did today, what it is worth. */
function Row({
  change,
  label,
  note,
  noteTone = 'muted',
  onPress,
  staked,
  value,
}: {
  change?: number
  label: string
  note: string
  noteTone?: 'gain' | 'loss' | 'muted'
  onPress: () => void
  staked?: boolean
  value: number | undefined
}) {
  const colors = useColors()
  return (
    <Press
      accessibilityHint="Opens it to sell, stake or buy more"
      accessibilityRole="button"
      onPress={onPress}
      scale={0.985}
      style={{
        alignItems: 'center',
        borderTopColor: colors.line,
        borderTopWidth: 1,
        flexDirection: 'row',
        gap: 8,
        minHeight: 58,
        paddingVertical: 8,
      }}
    >
      <View style={{ flex: 1 }}>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 6 }}>
          <Txt numberOfLines={1} style={{ flexShrink: 1 }} variant="label">
            {label}
          </Txt>
          {staked ? (
            <View style={{ backgroundColor: colors.bg, borderRadius: 5, paddingHorizontal: 5, paddingVertical: 1 }}>
              <Txt tone="muted" variant="caption">
                staked
              </Txt>
            </View>
          ) : null}
        </View>
        <Txt numberOfLines={1} tone={noteTone} variant="caption">
          {note}
        </Txt>
      </View>
      <Txt
        style={{ textAlign: 'right', width: COLUMNS.change }}
        tone={(change ?? 0) >= 0 ? 'gain' : 'loss'}
        variant="mono"
      >
        {formatChange(change) ?? ''}
      </Txt>
      <Txt numberOfLines={1} style={{ textAlign: 'right', width: COLUMNS.value }} variant="mono">
        {value === undefined ? 'No price' : formatUsd(value)}
      </Txt>
    </Press>
  )
}

/** A holding as a sheet selection: the same token the scanner would open, found by its ticker. */
const toSelection = (h: Holding): Selection => ({
  best: { coinId: h.coin_id ?? undefined, name: h.name, solanaMint: h.solana_mint ?? undefined, symbol: h.symbol },
  query: { kind: 'ticker', query: h.symbol },
})

export function WalletFeatureHoldings() {
  const { finds, holdings, positions } = useFinds()
  const { data, isError, isPending } = holdings
  const unstake = useUnstake()
  const router = useRouter()
  const colors = useColors()
  const quotes = useHoldingQuotes(finds)
  const [selling, setSelling] = useState<{ selection: Selection; side: 'sell' | 'stake' }>()
  const book = useBook()

  return (
    <View style={{ gap: 12 }}>
      <Txt variant="heading">Your finds</Txt>

      {isPending ? (
        <Txt tone="muted">Loading…</Txt>
      ) : isError ? (
        <Txt tone="muted">Could not load your finds. Pull down to try again.</Txt>
      ) : !finds.length ? (
        <View
          style={{
            alignItems: 'center',
            borderColor: colors.line,
            borderRadius: 24,
            borderStyle: 'dashed',
            borderWidth: 1.5,
            gap: 14,
            padding: 22,
          }}
        >
          <Txt style={{ textAlign: 'center' }} tone="muted">
            Nothing here yet. Scan something, tap its tag and buy it on devnet.
          </Txt>
          <Button label="Open scanner" onPress={() => router.navigate('/scan')} size="md" variant="secondary" />
        </View>
      ) : (
        <View style={{ backgroundColor: colors.surface, borderRadius: 16, paddingHorizontal: 14 }}>
          <View style={{ flexDirection: 'row', gap: 8, paddingBottom: 6, paddingTop: 12 }}>
            <Txt style={{ flex: 1 }} tone="muted" variant="caption">
              Token
            </Txt>
            <Txt style={{ textAlign: 'right', width: COLUMNS.change }} tone="muted" variant="caption">
              24h
            </Txt>
            <Txt style={{ textAlign: 'right', width: COLUMNS.value }} tone="muted" variant="caption">
              Value
            </Txt>
          </View>
          {finds.map((find: Find) => {
            const quote = quotes[priceKey(find)] ?? { usd: data?.prices[priceKey(find)] }
            const inWallet = walletUnits(find)
            const pnl = bookPnl(book[priceKey(find)], BigInt(find.units), quote.usd)
            const open = (side: 'sell' | 'stake') => () => {
              // The last receipt is about to be out of date.
              unstake.reset()
              setSelling({ selection: toSelection(find), side })
            }
            const worth = (units: bigint) => (quote.usd === undefined ? undefined : (Number(units) / 1e9) * quote.usd)

            return (
              <View key={find.mint}>
                {inWallet > 0n ? (
                  <Row
                    change={quote.change24h}
                    label={find.name}
                    note={`${formatTokenAmount(Number(inWallet) / 1e9)} ${find.symbol}${pnl ? `, ${formatPnl(pnl)}` : ''}`}
                    onPress={open('sell')}
                    value={worth(inWallet)}
                  />
                ) : null}
                {find.staked.map((position) => (
                  <View key={position.id} style={{ paddingBottom: 10 }}>
                    <Row
                      change={quote.change24h}
                      label={find.name}
                      note={`${formatTokenAmount(Number(position.amount) / 1e9)} ${find.symbol}, ${earnedLabel(position)}`}
                      noteTone={position.earnedLamports === '0' ? 'muted' : 'gain'}
                      onPress={open('stake')}
                      staked
                      value={worth(BigInt(position.amount))}
                    />
                    <View style={{ alignSelf: 'flex-end' }}>
                      <Button
                        busy={unstake.isPending && unstake.variables?.id === position.id}
                        compact
                        disabled={unstake.isPending}
                        label="Unstake"
                        onPress={() => unstake.mutate(position)}
                        variant="secondary"
                      />
                    </View>
                  </View>
                ))}
              </View>
            )
          })}
          {positions.data?.positions.length ? (
            <View style={{ borderTopColor: colors.line, borderTopWidth: 1, paddingVertical: 12 }}>
              <Txt tone="muted" variant="caption">
                {`Next staking reward in about ${positions.data.nextRewardHours} h.`}
              </Txt>
            </View>
          ) : null}
        </View>
      )}
      <UnstakeResult unstake={unstake} />
      {positions.isError ? (
        <Txt tone="warn" variant="caption">
          Could not load your staked tokens. Pull down to try again.
        </Txt>
      ) : null}
      <Txt tone="faint" variant="caption">
        Devnet mirrors, valued at live CoinGecko prices. Tap one to sell or stake.
      </Txt>
      {selling ? (
        <ScanUiSheet
          initialSide={selling.side}
          onClose={() => setSelling(undefined)}
          record={false}
          selection={selling.selection}
        />
      ) : null}
    </View>
  )
}
