import { useEffect } from 'react'
import { ScrollView } from 'react-native'

import { useMarket } from '@/features/market/data-access/use-market'
import type { Query } from '@/features/market/resolve'
import type { TrayItem } from '@/features/scan/tray'
import { formatChange, formatUsd, plural } from '@/features/scan/ui/format'
import { type Selection } from '@/features/scan/ui/scan-ui-label'
import { useColors } from '@/features/ui/colors'
import { Press } from '@/features/ui/press'
import { Txt } from '@/features/ui/text'

const ROW = 42

function TrayRow({
  first,
  item,
  onPress,
}: {
  first: boolean
  item: TrayItem
  onPress: (selection: Selection) => void
}) {
  const colors = useColors()
  // Same cache as the live tag, so the tray costs no extra requests.
  const { best, lookalikes, price } = useMarket(item.query)
  if (!best) return null
  const change = formatChange(price?.change24h)
  const up = (price?.change24h ?? 0) >= 0

  return (
    <Press
      accessibilityLabel={`${best.symbol}, ${formatUsd(price?.usd)}. Open details`}
      accessibilityRole="button"
      onPress={() => onPress({ best, query: item.query })}
      scale={0.985}
      style={{
        alignItems: 'center',
        borderTopColor: colors.line,
        borderTopWidth: first ? 0 : 1,
        flexDirection: 'row',
        gap: 10,
        height: ROW,
      }}
    >
      <Txt numberOfLines={1} style={{ flex: 1, fontSize: 14 }} variant="label">
        {best.name}
        <Txt tone={lookalikes > 0 ? 'warn' : 'muted'} variant="caption">
          {`  ${best.symbol}${lookalikes > 0 ? `, ${plural(lookalikes, 'lookalike')}` : ''}`}
        </Txt>
      </Txt>
      <Txt style={{ fontSize: 14 }} variant="mono">
        {formatUsd(price?.usd)}
      </Txt>
      <Txt style={{ fontSize: 14, textAlign: 'right', width: 66 }} tone={up ? 'gain' : 'loss'} variant="mono">
        {change ?? ''}
      </Txt>
    </Press>
  )
}

/** Everything found this session, so a tag is still reachable after the camera moves on. Three rows, then scrolls. */
export function ScanUiTray({ items, onPress }: { items: TrayItem[]; onPress: (selection: Selection) => void }) {
  const colors = useColors()
  if (!items.length) return null
  return (
    <ScrollView
      contentContainerStyle={{ paddingHorizontal: 12 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      style={{
        alignSelf: 'stretch',
        backgroundColor: colors.surface,
        borderRadius: 14,
        flexGrow: 0,
        marginHorizontal: 12,
        maxHeight: ROW * 3 + 2,
      }}
    >
      {items.map((item, index) => (
        <TrayRow first={index === 0} item={item} key={item.token} onPress={onPress} />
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
