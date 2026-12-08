import { Card } from 'heroui-native/card'
import { Text, View } from 'react-native'

import { useHoldings } from '@/features/market/data-access/use-holdings'
import { priceKey } from '@/features/market/portfolio'
import { formatUsd } from '@/features/scan/ui/format'

export function WalletFeatureHoldings() {
  const { data, isError, isPending } = useHoldings()

  return (
    <Card className="w-full gap-3 p-4">
      <Card.Body className="gap-3">
        <View className="flex-row items-baseline justify-between">
          <Card.Title className="text-xl font-bold">Holdings</Card.Title>
          {data?.holdings.length ? (
            <Text className="text-xl font-bold text-neutral-900 dark:text-white">{formatUsd(data.total)}</Text>
          ) : null}
        </View>
        {isPending ? (
          <Text className="text-base text-neutral-500">Loading…</Text>
        ) : isError ? (
          <Text className="text-base text-neutral-500">Could not load holdings.</Text>
        ) : !data?.holdings.length ? (
          <Text className="text-base text-neutral-500">Nothing yet. Scan something and buy it on devnet.</Text>
        ) : (
          data.holdings.map((h) => {
            const price = data.prices[priceKey(h)]
            return (
              <View className="flex-row items-center justify-between" key={h.mint}>
                <View className="flex-1">
                  <Text className="text-base font-semibold text-neutral-900 dark:text-white">{h.symbol}</Text>
                  <Text className="text-sm text-neutral-500" numberOfLines={1}>
                    {`${h.amount.toPrecision(4)} · ${h.name}`}
                  </Text>
                </View>
                <Text className="text-base text-neutral-900 dark:text-white">
                  {price === undefined ? 'No price' : formatUsd(h.amount * price)}
                </Text>
              </View>
            )
          })
        )}
        <Text className="text-xs text-neutral-500">Devnet mirrors valued at live CoinGecko prices.</Text>
      </Card.Body>
    </Card>
  )
}
