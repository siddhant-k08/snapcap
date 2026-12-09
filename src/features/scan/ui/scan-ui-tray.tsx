import { useEffect } from 'react'
import { ScrollView, View } from 'react-native'
import Animated, { Easing, FadeIn, LinearTransition, ReduceMotion } from 'react-native-reanimated'

import { useMarket } from '@/features/market/data-access/use-market'
import type { Query } from '@/features/market/resolve'
import type { TrayItem } from '@/features/scan/tray'
import { formatChange, formatUsd, plural } from '@/features/scan/ui/format'
import { type Selection } from '@/features/scan/ui/scan-ui-label'
import { Press } from '@/features/ui/press'
import { Txt } from '@/features/ui/text'

const EASE = Easing.bezier(0.23, 1, 0.32, 1)

function TrayTag({ item, onPress }: { item: TrayItem; onPress: (selection: Selection) => void }) {
  // Same cache as the live tag, so the tray costs no extra requests.
  const { best, lookalikes, price } = useMarket(item.query)
  if (!best) return null
  const change = formatChange(price?.change24h)
  const up = (price?.change24h ?? 0) >= 0

  return (
    <Animated.View
      entering={FadeIn.duration(200).easing(EASE).reduceMotion(ReduceMotion.System)}
      layout={LinearTransition.duration(220).easing(EASE).reduceMotion(ReduceMotion.System)}
    >
      <Press
        accessibilityLabel={`${best.symbol}, ${formatUsd(price?.usd)}. Open details`}
        accessibilityRole="button"
        onPress={() => onPress({ best, query: item.query })}
        style={{
          backgroundColor: 'rgba(8,14,10,0.9)',
          borderColor: 'rgba(140,195,81,0.4)',
          borderRadius: 14,
          borderWidth: 1,
          gap: 1,
          minWidth: 104,
          paddingHorizontal: 11,
          paddingVertical: 8,
        }}
      >
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8, justifyContent: 'space-between' }}>
          <Txt numberOfLines={1} style={{ color: '#EEF4E8', maxWidth: 96 }} variant="label">
            {best.symbol}
          </Txt>
          {change ? (
            <Txt style={{ color: up ? '#8CC351' : '#FF6B61', fontSize: 12 }} variant="mono">
              {change}
            </Txt>
          ) : null}
        </View>
        <Txt style={{ color: '#C9D6CC', fontSize: 13 }} variant="mono">
          {formatUsd(price?.usd)}
        </Txt>
        {lookalikes > 0 ? (
          <Txt style={{ color: '#F2B544' }} variant="caption">
            {plural(lookalikes, 'lookalike')}
          </Txt>
        ) : null}
      </Press>
    </Animated.View>
  )
}

/** Everything found this session, so a tag is still reachable after the camera moves on. */
export function ScanUiTray({ items, onPress }: { items: TrayItem[]; onPress: (selection: Selection) => void }) {
  if (!items.length) return null
  return (
    <ScrollView
      contentContainerStyle={{ alignItems: 'flex-end', gap: 8, paddingHorizontal: 16 }}
      horizontal
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      style={{ alignSelf: 'stretch', flexGrow: 0 }}
    >
      {items.map((item) => (
        <TrayTag item={item} key={item.token} onPress={onPress} />
      ))}
    </ScrollView>
  )
}

/** Resolves a snapped photo's query off screen, then hands back its token or says there was none. */
export function ScanUiResolver({
  onMissing,
  onResolved,
  query,
}: {
  onMissing: () => void
  onResolved: (selection: Selection) => void
  query: Query
}) {
  const { best, isError, isPending } = useMarket(query)
  useEffect(() => {
    if (best) onResolved({ best, query })
    else if (!isPending || isError) onMissing()
    // Runs when resolution settles, not when the callbacks change identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [best, isPending, isError])
  return null
}
