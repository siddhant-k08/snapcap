import { useEffect } from 'react'
import { View } from 'react-native'
import Animated, { Easing, ReduceMotion, ZoomIn } from 'react-native-reanimated'

import { useMarket } from '@/features/market/data-access/use-market'
import type { Candidate, Query } from '@/features/market/resolve'
import { formatChange, formatUsd, plural } from '@/features/scan/ui/format'
import { useColors } from '@/features/ui/colors'
import { Press } from '@/features/ui/press'
import { Txt } from '@/features/ui/text'

/** The widest a tag gets; it hugs its text and stays centred on what it found. */
export const LABEL_WIDTH = 240

export interface Selection {
  best: Candidate
  query: Query
}

const EASE = Easing.bezier(0.23, 1, 0.32, 1)

/** A specimen tag pinned to what the camera found: symbol, live price, move, and a warning if it has lookalikes. */
/** The token a find resolved to, as one key: a ticker and a name for the same coin share it. */
export const tokenKey = (best: Candidate) => best.coinId ?? best.solanaMint ?? best.symbol

/** About how tall a tag is with its lookalike line, used to keep it clear of the controls below. */
export const LABEL_HEIGHT = 50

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

  const arrow = up ? '▲' : '▼'

  return (
    <Animated.View
      entering={ZoomIn.duration(180).easing(EASE).reduceMotion(ReduceMotion.System)}
      pointerEvents="box-none"
      style={{
        alignItems: 'center',
        left: x - LABEL_WIDTH / 2,
        position: 'absolute',
        top: maxTop === undefined ? y + 10 : Math.min(y + 10, maxTop),
        width: LABEL_WIDTH,
      }}
    >
      <Press
        accessibilityRole="button"
        disabled={!best}
        hitSlop={8}
        onPress={() => best && onPress({ best, query })}
        style={{
          backgroundColor: colors.bg,
          borderColor: colors.line,
          borderRadius: 8,
          borderWidth: 1,
          maxWidth: LABEL_WIDTH,
          paddingHorizontal: 9,
          paddingVertical: 6,
        }}
      >
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
          <Txt numberOfLines={1} style={{ flexShrink: 1, fontSize: 13 }} variant="label">
            {best ? `${best.symbol} ${formatUsd(price?.usd)}` : query.query.slice(0, 12)}
          </Txt>
          {change ? (
            <Txt style={{ fontSize: 12 }} tone={up ? 'gain' : 'loss'} variant="mono">
              {`${arrow} ${change.replace(/^[+-]/, '')}`}
            </Txt>
          ) : null}
        </View>
        {!best ? (
          <Txt tone="muted" variant="caption">
            {isPending ? 'Looking up…' : isError ? 'Lookup failed' : 'No market found'}
          </Txt>
        ) : badge ? (
          <Txt tone="warn" variant="caption">
            {badge}
          </Txt>
        ) : null}
      </Press>
    </Animated.View>
  )
}
