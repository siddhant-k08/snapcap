import { useRouter } from 'expo-router'
import { View } from 'react-native'

import { useHoldings } from '@/features/market/data-access/use-holdings'
import { priceKey } from '@/features/market/portfolio'
import { formatUsd } from '@/features/scan/ui/format'
import { Avatar } from '@/features/ui/avatar'
import { Button } from '@/features/ui/button'
import { useColors } from '@/features/ui/colors'
import { Card } from '@/features/ui/screen'
import { Txt } from '@/features/ui/text'

export function WalletFeatureHoldings() {
  const { data, isError, isPending } = useHoldings()
  const router = useRouter()
  const colors = useColors()
  const holdings = data?.holdings ?? []

  return (
    <View style={{ gap: 12 }}>
      <View style={{ alignItems: 'baseline', flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt variant="heading">Your finds</Txt>
        {holdings.length ? <Txt variant="mono">{formatUsd(data?.total)}</Txt> : null}
      </View>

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
            const price = data?.prices[priceKey(h)]
            return (
              <View
                key={h.mint}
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
                <Avatar symbol={h.symbol} />
                <View style={{ flex: 1 }}>
                  <Txt variant="label">{h.symbol}</Txt>
                  <Txt numberOfLines={1} tone="muted" variant="small">
                    {h.name}
                  </Txt>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Txt variant="mono">{price === undefined ? 'No price' : formatUsd(h.amount * price)}</Txt>
                  <Txt tone="muted" variant="caption">
                    {`${h.amount.toPrecision(4)} ${h.symbol}`}
                  </Txt>
                </View>
              </View>
            )
          })}
        </Card>
      )}
      <Txt tone="faint" variant="caption">
        Devnet mirrors, valued at live CoinGecko prices.
      </Txt>
    </View>
  )
}
