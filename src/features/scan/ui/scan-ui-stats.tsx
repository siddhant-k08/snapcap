import Ionicons from '@expo/vector-icons/Ionicons'
import { Linking, View } from 'react-native'

import { useStats } from '@/features/market/data-access/use-asset-details'
import type { Candidate } from '@/features/market/resolve'
import { statLinks, statRows } from '@/features/market/stats'
import { useColors } from '@/features/ui/colors'
import { Press } from '@/features/ui/press'
import { Txt } from '@/features/ui/text'

/** Token facts as a two-column table, then the project's own site and X account. */
export function ScanUiStats({
  extra = [],
  token,
}: {
  /** Facts the sheet already knows from its own checks, after the market figures. */
  extra?: { label: string; value: string }[]
  token: Pick<Candidate, 'coinId' | 'solanaMint'>
}) {
  const colors = useColors()
  const { data } = useStats(token)
  // The all-time high sits under the chart instead.
  const rows = [...(data ? statRows(data).filter((row) => row.label !== 'All-time high') : []), ...extra]
  const links = data ? statLinks(data) : []
  if (!rows.length && !links.length) return null

  return (
    <View style={{ gap: 12 }}>
      {rows.length ? (
        <View style={{ columnGap: 18, flexDirection: 'row', flexWrap: 'wrap' }}>
          {rows.map((row) => (
            <View
              accessible
              key={row.label}
              style={{
                alignItems: 'center',
                borderTopColor: colors.line,
                borderTopWidth: 1,
                flexBasis: '45%',
                flexDirection: 'row',
                flexGrow: 1,
                gap: 6,
                height: 40,
                justifyContent: 'space-between',
              }}
            >
              <Txt numberOfLines={1} tone="muted" variant="small">
                {row.label}
              </Txt>
              <Txt numberOfLines={1} style={{ fontSize: 14 }} variant="label">
                {row.value}
              </Txt>
            </View>
          ))}
        </View>
      ) : null}
      {links.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {links.map((link) => (
            <Press
              accessibilityHint="Opens in your browser"
              accessibilityRole="link"
              key={link.url}
              onPress={() => void Linking.openURL(link.url)}
              style={{
                alignItems: 'center',
                backgroundColor: colors.surface,
                borderRadius: 10,
                flexDirection: 'row',
                gap: 6,
                minHeight: 36,
                paddingHorizontal: 12,
              }}
            >
              <Ionicons
                color={colors.ink}
                name={link.url.startsWith('https://x.com/') ? 'logo-x' : 'globe-outline'}
                size={15}
              />
              <Txt numberOfLines={1} variant="small">
                {link.label}
              </Txt>
            </Press>
          ))}
        </View>
      ) : null}
    </View>
  )
}
