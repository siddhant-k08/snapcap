import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'

import { type Pnl, bookPnl } from '@/features/market/book'
import { useBook } from '@/features/market/data-access/book-store'
import { useChart } from '@/features/market/data-access/use-asset-details'
import { useHoldingQuotes, useHoldings } from '@/features/market/data-access/use-holdings'
import { formatTokenAmount } from '@/features/market/estimate'
import { type Holding, priceKey } from '@/features/market/portfolio'
import type { Price } from '@/features/market/data-access/use-market'
import { formatChange, formatPnl, formatUsd, pnlUp } from '@/features/scan/ui/format'
import type { Selection } from '@/features/scan/ui/scan-ui-label'
import { ScanUiSheet } from '@/features/scan/ui/scan-ui-sheet'
import { Avatar } from '@/features/ui/avatar'
import { Button } from '@/features/ui/button'
import { useColors } from '@/features/ui/colors'
import { MiniChart } from '@/features/ui/mini-chart'
import { Press } from '@/features/ui/press'
import { Card } from '@/features/ui/screen'
import { Txt } from '@/features/ui/text'

function HoldingRow({
  first,
  holding: h,
  onPress,
  pnl,
  quote,
}: {
  first: boolean
  holding: Holding
  onPress: () => void
  /** Since you bought it here; absent for tokens bought elsewhere. */
  pnl: Pnl | undefined
  quote: Price
}) {
  const colors = useColors()
  const chart = useChart({ coinId: h.coin_id, solanaMint: h.solana_mint })
  const change = formatChange(quote.change24h)

  return (
    <Press
      accessibilityHint="Opens it to sell or buy more"
      accessibilityRole="button"
      onPress={onPress}
      scale={0.985}
      style={{
        alignItems: 'center',
        borderTopColor: colors.line,
        borderTopWidth: first ? 0 : 1,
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
  const { data, isError, isPending } = useHoldings()
  const router = useRouter()
  const colors = useColors()
  const holdings = data?.holdings ?? []
  const quotes = useHoldingQuotes(holdings)
  const [selling, setSelling] = useState<Selection>()
  const book = useBook()

  return (
    <View style={{ gap: 12 }}>
      <Txt variant="heading">Your finds</Txt>

      {isPending ? (
        <Txt tone="muted">Loading…</Txt>
      ) : isError ? (
        <Txt tone="muted">Could not load your finds. Pull down to try again.</Txt>
      ) : !holdings.length ? (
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
          {holdings.map((h, index) => {
            const quote = quotes[priceKey(h)] ?? { usd: data?.prices[priceKey(h)] }
            return (
              <HoldingRow
                first={index === 0}
                holding={h}
                key={h.mint}
                onPress={() => setSelling(toSelection(h))}
                pnl={bookPnl(book[priceKey(h)], BigInt(h.units), quote.usd)}
                quote={quote}
              />
            )
          })}
        </Card>
      )}
      <Txt tone="faint" variant="caption">
        Devnet mirrors, valued at live CoinGecko prices. Tap one to sell.
      </Txt>
      {selling ? (
        <ScanUiSheet initialSide="sell" onClose={() => setSelling(undefined)} record={false} selection={selling} />
      ) : null}
    </View>
  )
}
