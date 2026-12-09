import { useEffect } from 'react'
import { View } from 'react-native'
import Animated, { Easing, ReduceMotion, ZoomIn } from 'react-native-reanimated'

import { useMarket } from '@/features/market/data-access/use-market'
import type { Candidate, Query } from '@/features/market/resolve'
import { formatChange, formatUsd, plural } from '@/features/scan/ui/format'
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
/** The token a find resolved to, as one key: a ticker and a name for the same coin share it. */
export const tokenKey = (best: Candidate) => best.coinId ?? best.solanaMint ?? best.symbol

/** About how tall a tag is with its lookalike line, used to keep it clear of the controls below. */
export const LABEL_HEIGHT = 96

export function ScanUiLabel({
  maxTop,
  onPress,
  onResolved,
  query,
  x,
  y,
}: {
  /** Lowest the tag may sit, so text near the bottom does not push it under the tray and dock. */
  maxTop?: number
  onPress: (selection: Selection) => void
  /** Called once the tag knows its token, so the scanner can keep it in the catch tray. */
  onResolved?: (selection: Selection) => void
  query: Query
  x: number
  y: number
}) {
  const colors = useColors()
  const { best, isError, isPending, lookalikes, price } = useMarket(query)
  const change = formatChange(price?.change24h)
  const up = (price?.change24h ?? 0) >= 0
  const resolvedKey = best ? tokenKey(best) : undefined
  useEffect(() => {
    if (best) onResolved?.({ best, query })
    // Once per token, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedKey])
  const badge =
    lookalikes > 0 ? plural(lookalikes, 'lookalike') : query.kind === 'asset' && best ? 'Tokenized' : undefined

  return (
    <Animated.View
      entering={ZoomIn.duration(180).easing(EASE).reduceMotion(ReduceMotion.System)}
      style={{
        left: x - LABEL_WIDTH / 2,
        position: 'absolute',
        top: maxTop === undefined ? y + 10 : Math.min(y + 10, maxTop),
        width: LABEL_WIDTH,
      }}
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
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: 5, marginTop: 4 }}>
            <View style={{ backgroundColor: colors.warn, borderRadius: 3, height: 6, width: 6 }} />
            <Txt style={{ color: '#F2B544' }} variant="caption">
              {badge}
            </Txt>
          </View>
        ) : null}
      </Press>
    </Animated.View>
  )
}
