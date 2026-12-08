import { Pressable, Text, View } from 'react-native'

import { useMarket } from '@/features/market/data-access/use-market'
import type { Candidate, Query } from '@/features/market/resolve'
import { formatChange, formatUsd } from '@/features/scan/ui/format'

export const LABEL_WIDTH = 172

export interface Selection {
  best: Candidate
  query: Query
}

export function ScanUiLabel({
  onPress,
  query,
  x,
  y,
}: {
  onPress: (selection: Selection) => void
  query: Query
  x: number
  y: number
}) {
  const { best, isError, isPending, lookalikes, price } = useMarket(query)
  const change = formatChange(price?.change24h)
  const badge = lookalikes > 0 ? `${lookalikes} lookalikes` : query.kind === 'asset' && best ? 'Tokenized' : undefined

  return (
    <Pressable
      accessibilityRole="button"
      className="absolute rounded-2xl px-3 py-2 active:opacity-70"
      disabled={!best}
      onPress={() => best && onPress({ best, query })}
      style={{ backgroundColor: 'rgba(0,0,0,0.8)', left: x - LABEL_WIDTH / 2, top: y, width: LABEL_WIDTH }}
    >
      <Text className="text-base font-bold text-white" numberOfLines={1}>
        {best?.symbol ?? query.query.slice(0, 12)}
      </Text>
      {best ? (
        <View className="flex-row gap-2">
          <Text className="text-sm text-white">{formatUsd(price?.usd)}</Text>
          {change ? (
            <Text className="text-sm" style={{ color: price!.change24h! >= 0 ? '#4ade80' : '#f87171' }}>
              {change}
            </Text>
          ) : null}
        </View>
      ) : (
        <Text className="text-sm" style={{ color: '#d4d4d4' }}>
          {isPending ? 'Looking up…' : isError ? 'Lookup failed' : 'No market found'}
        </Text>
      )}
      {badge ? (
        <Text className="text-xs" style={{ color: '#fcd34d' }}>
          {badge}
        </Text>
      ) : null}
    </Pressable>
  )
}
