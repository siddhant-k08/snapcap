import { View } from 'react-native'
import Animated, { Easing, FadeIn, ReduceMotion, ZoomIn } from 'react-native-reanimated'

import { useMarket } from '@/features/market/data-access/use-market'
import type { Candidate, Query } from '@/features/market/resolve'
import { formatChange, formatUsd } from '@/features/scan/ui/format'
import { useColors } from '@/features/ui/colors'
import { Press } from '@/features/ui/press'
import { Txt } from '@/features/ui/text'

export const LABEL_WIDTH = 176

export interface Selection {
  best: Candidate
  query: Query
}

const EASE = Easing.bezier(0.23, 1, 0.32, 1)

/** A specimen tag pinned to what the camera found: symbol, live price, move, and a warning if it has lookalikes. */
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
  const colors = useColors()
  const { best, isError, isPending, lookalikes, price } = useMarket(query)
  const change = formatChange(price?.change24h)
  const up = (price?.change24h ?? 0) >= 0
  const badge = lookalikes > 0 ? `${lookalikes} lookalikes` : query.kind === 'asset' && best ? 'Tokenized' : undefined

  return (
    <Animated.View
      entering={ZoomIn.duration(180).easing(EASE).reduceMotion(ReduceMotion.System)}
      style={{ left: x - LABEL_WIDTH / 2, position: 'absolute', top: y, width: LABEL_WIDTH }}
    >
      <Press
        accessibilityRole="button"
        disabled={!best}
        onPress={() => best && onPress({ best, query })}
        style={{
          backgroundColor: 'rgba(8,14,10,0.9)',
          borderColor: 'rgba(140,195,81,0.55)',
          borderRadius: 16,
          borderWidth: 1,
          gap: 2,
          paddingBottom: 10,
          paddingHorizontal: 12,
          paddingTop: 14,
        }}
      >
        {/* The tag's punched hole. */}
        <View
          style={{
            backgroundColor: colors.lime,
            borderColor: 'rgba(8,14,10,0.9)',
            borderRadius: 5,
            borderWidth: 2,
            height: 10,
            left: LABEL_WIDTH / 2 - 5,
            position: 'absolute',
            top: -5,
            width: 10,
          }}
        />
        <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt numberOfLines={1} style={{ color: '#EEF4E8', flexShrink: 1 }} variant="heading">
            {best?.symbol ?? query.query.slice(0, 12)}
          </Txt>
          {change ? (
            <Txt style={{ color: up ? '#8CC351' : '#FF6B61' }} variant="mono">
              {change}
            </Txt>
          ) : null}
        </View>
        {best ? (
          <Txt style={{ color: '#EEF4E8' }} variant="mono">
            {formatUsd(price?.usd)}
          </Txt>
        ) : (
          <Txt style={{ color: '#8A9C8F' }} variant="small">
            {isPending ? 'Looking up…' : isError ? 'Lookup failed' : 'No market found'}
          </Txt>
        )}
        {badge ? (
          <Animated.View
            entering={FadeIn.duration(160)}
            style={{ alignItems: 'center', flexDirection: 'row', gap: 5, marginTop: 4 }}
          >
            <View style={{ backgroundColor: colors.warn, borderRadius: 3, height: 6, width: 6 }} />
            <Txt style={{ color: '#F2B544' }} variant="caption">
              {badge}
            </Txt>
          </Animated.View>
        ) : null}
      </Press>
    </Animated.View>
  )
}
