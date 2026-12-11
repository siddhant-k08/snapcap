import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'

import { type Pnl, bookPnl } from '@/features/market/book'
import { useBook } from '@/features/market/data-access/book-store'
import { useChart } from '@/features/market/data-access/use-asset-details'
import { useHoldingQuotes } from '@/features/market/data-access/use-holdings'
import { useFinds, useUnstake } from '@/features/market/data-access/use-stake'
import { formatTokenAmount } from '@/features/market/estimate'
import { type Holding, priceKey } from '@/features/market/portfolio'
import type { Find } from '@/features/market/stake'
import type { Price } from '@/features/market/data-access/use-market'
import { formatChange, formatPnl, formatUsd, pnlUp } from '@/features/scan/ui/format'
import type { Selection } from '@/features/scan/ui/scan-ui-label'
import { ScanUiSheet } from '@/features/scan/ui/scan-ui-sheet'
import { StakedPosition, UnstakeResult } from '@/features/scan/ui/scan-ui-staked'
import { Avatar } from '@/features/ui/avatar'
import { Button } from '@/features/ui/button'
import { useColors } from '@/features/ui/colors'
import { MiniChart } from '@/features/ui/mini-chart'
import { Press } from '@/features/ui/press'
import { Card } from '@/features/ui/screen'
import { Txt } from '@/features/ui/text'

function HoldingRow({
  holding: h,
  onPress,
  pnl,
  quote,
}: {
  holding: Holding
  onPress: () => void
  /** Since you bought it here; absent for tokens bought elsewhere. */
  pnl: Pnl | undefined
  quote: Price
}) {
  const chart = useChart({ coinId: h.coin_id, solanaMint: h.solana_mint })
  const change = formatChange(quote.change24h)

  return (
    <Press
      accessibilityHint="Opens it to sell, stake or buy more"
      accessibilityRole="button"
      onPress={onPress}
      scale={0.985}
      style={{
        alignItems: 'center',
        flexDirection: 'row',
        gap: 12,
        paddingHorizontal: 18,
        paddingVertical: 14,
      }}
    >
      <Avatar symbol={h.symbol} />
      <View style={{ flex: 1 }}>
        <Txt numberOfLines={1} variant="label">
          {h.name}
        </Txt>
        <Txt numberOfLines={1} tone="muted" variant="small">
          {`${formatTokenAmount(h.amount)} ${h.symbol}`}
        </Txt>
        {pnl ? (
          <Txt
            accessibilityLabel={`${formatPnl(pnl)} since you bought it`}
            numberOfLines={1}
            tone={pnlUp(pnl) ? 'gain' : 'loss'}
            style={{ fontSize: 12 }}
            variant="mono"
          >
            {formatPnl(pnl)}
          </Txt>
        ) : null}
      </View>
      {chart.data && chart.data.length > 1 ? <MiniChart closes={chart.data} /> : null}
      <View style={{ alignItems: 'flex-end', minWidth: 72 }}>
        <Txt variant="mono">{quote.usd === undefined ? 'No price' : formatUsd(h.amount * quote.usd)}</Txt>
        {change ? (
          <Txt tone={(quote.change24h ?? 0) >= 0 ? 'gain' : 'loss'} style={{ fontSize: 12 }} variant="mono">
            {`${change} 24h`}
          </Txt>
        ) : null}
      </View>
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
        <Card padded={false}>
          {finds.map((h: Find, index) => {
            const quote = quotes[priceKey(h)] ?? { usd: data?.prices[priceKey(h)] }
            // Everything staked leaves nothing to sell, so the sheet opens on Stake.
            const allStaked = h.staked.length > 0 && !data?.holdings.some((held) => held.mint === h.mint)
            return (
              <View key={h.mint} style={{ borderTopColor: colors.line, borderTopWidth: index === 0 ? 0 : 1 }}>
                <HoldingRow
                  holding={h}
                  onPress={() => {
                    // The last receipt is about to be out of date.
                    unstake.reset()
                    setSelling({ selection: toSelection(h), side: allStaked ? 'stake' : 'sell' })
                  }}
                  pnl={bookPnl(book[priceKey(h)], BigInt(h.units), quote.usd)}
                  quote={quote}
                />
                {h.staked.length ? (
                  <View style={{ gap: 10, paddingBottom: 14, paddingLeft: 70, paddingRight: 18 }}>
                    {h.staked.map((position) => (
                      <StakedPosition key={position.id} position={position} unstake={unstake} />
                    ))}
                  </View>
                ) : null}
              </View>
            )
          })}
        </Card>
      )}
      <UnstakeResult unstake={unstake} />
      {positions.isError ? (
        <Txt tone="warn" variant="caption">
          Could not load your staked tokens. Pull down to try again.
        </Txt>
      ) : positions.data?.positions.length ? (
        <Txt tone="muted" variant="caption">
          {`Next staking reward in about ${positions.data.nextRewardHours} h.`}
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
