import Ionicons from '@expo/vector-icons/Ionicons'
import { Linking, View } from 'react-native'

import { useStats } from '@/features/market/data-access/use-asset-details'
import type { Candidate } from '@/features/market/resolve'
import { statLinks, statRows } from '@/features/market/stats'
import { useColors } from '@/features/ui/colors'
import { Press } from '@/features/ui/press'
import { Txt } from '@/features/ui/text'

/** Market cap, volume and the rest in two columns, then the project's own site and X account. */
export function ScanUiStats({ token }: { token: Pick<Candidate, 'coinId' | 'solanaMint'> }) {
  const colors = useColors()
  const { data } = useStats(token)
  if (!data) return null
  const rows = statRows(data)
  const links = statLinks(data)
  if (!rows.length && !links.length) return null

  return (
    <View style={{ gap: 12 }}>
      {rows.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}>
          {rows.map((row) => (
            <View
              accessible
              key={row.label}
              // The high carries a distance from it too, so it takes the whole line.
              style={{ gap: 2, paddingRight: 12, width: row.label === 'All-time high' ? '100%' : '50%' }}
            >
              <Txt tone="muted" variant="caption">
                {row.label}
              </Txt>
              <Txt numberOfLines={1} variant="mono">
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
                backgroundColor: colors.raised,
                borderRadius: 14,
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
