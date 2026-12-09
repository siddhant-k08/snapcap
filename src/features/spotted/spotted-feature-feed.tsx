import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useState } from 'react'
import Ionicons from '@expo/vector-icons/Ionicons'
import { FlatList, RefreshControl, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { type Scan, toSelection, useSpotted } from '@/features/market/data-access/use-spotted'
import type { Price } from '@/features/market/data-access/use-market'
import { timeAgo } from '@/features/market/portfolio'
import { formatChange } from '@/features/scan/ui/format'
import type { Selection } from '@/features/scan/ui/scan-ui-label'
import { ScanUiSheet } from '@/features/scan/ui/scan-ui-sheet'
import { useSeekerProfiles } from '@/features/seeker/use-seeker'
import { SessionUiPrompt } from '@/features/session/session-ui-prompt'
import { type SeekerProfile, whoLabel } from '@/features/seeker/who'
import { Avatar } from '@/features/ui/avatar'
import { useColors } from '@/features/ui/colors'
import { Pill } from '@/features/ui/pill'
import { Press } from '@/features/ui/press'
import { DOCK_HEIGHT } from '@/features/ui/screen'
import { useFeedQuotes } from '@/features/spotted/use-feed-quotes'
import { type Trending, useTrending } from '@/features/spotted/use-trending'
import { Txt } from '@/features/ui/text'

const HOW: Record<Scan['kind'], string> = {
  address: 'from an address',
  asset: 'in the real world',
  name: 'by name',
  ticker: 'by ticker',
}

function ScanRow({
  first,
  isMine,
  onPress,
  profile,
  quote,
  scan,
}: {
  first: boolean
  isMine: boolean
  onPress: () => void
  profile: SeekerProfile | undefined
  quote: Price | undefined
  scan: Scan
}) {
  const colors = useColors()
  const who = whoLabel({ isMine, profile, wallet: scan.wallet })

  return (
    <Press
      accessibilityRole="button"
      onPress={onPress}
      scale={0.985}
      style={{
        alignItems: 'center',
        borderTopColor: colors.line,
        borderTopWidth: first ? 0 : 1,
        flexDirection: 'row',
        gap: 12,
        paddingVertical: 14,
      }}
    >
      <Avatar image={scan.image} size={42} symbol={scan.symbol} />
      <View style={{ flex: 1, gap: 1 }}>
        <View style={{ alignItems: 'baseline', flexDirection: 'row', gap: 8 }}>
          <Txt variant="label">{scan.symbol}</Txt>
          <Txt numberOfLines={1} style={{ flexShrink: 1 }} tone="muted" variant="small">
            {scan.name}
          </Txt>
        </View>
        <Txt numberOfLines={1} tone="muted" variant="caption">
          {`${who} spotted it ${HOW[scan.kind]}, ${timeAgo(scan.created_at)}`}
        </Txt>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        {quote?.change24h !== undefined ? (
          <Txt tone={quote.change24h >= 0 ? 'gain' : 'loss'} style={{ fontSize: 13 }} variant="mono">
            {formatChange(quote.change24h)}
          </Txt>
        ) : null}
        {profile?.sgt ? (
          <Pill accessibilityLabel="Seeker owner" tone="lime">
            Seeker
          </Pill>
        ) : null}
      </View>
    </Press>
  )
}

function TrendingStrip({ items, onPress }: { items: Trending[]; onPress: (item: Trending) => void }) {
  const colors = useColors()
  if (!items.length) return null

  return (
    <View style={{ gap: 10, paddingBottom: 14 }}>
      <Txt tone="muted" variant="label">
        Trending today
      </Txt>
      <ScrollView
        contentContainerStyle={{ gap: 8, paddingRight: 20 }}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -20 }}
      >
        <View style={{ width: 12 }} />
        {items.map((item, index) => (
          <Press
            accessibilityLabel={`${item.symbol}, spotted by ${item.spotters} ${item.spotters === 1 ? 'person' : 'people'} today`}
            accessibilityRole="button"
            key={item.id}
            onPress={() => onPress(item)}
            style={{
              alignItems: 'center',
              backgroundColor: colors.surface,
              borderColor: index === 0 ? colors.lime : colors.line,
              borderRadius: 18,
              borderWidth: 1,
              flexDirection: 'row',
              gap: 8,
              paddingHorizontal: 10,
              paddingVertical: 8,
            }}
          >
            <Avatar image={item.image} size={28} symbol={item.symbol} />
            <View>
              <Txt variant="label">{item.symbol}</Txt>
              <View style={{ alignItems: 'center', flexDirection: 'row', gap: 4 }}>
                <Ionicons color={colors.muted} name="people-outline" size={12} />
                <Txt tone="muted" variant="caption">
                  {item.spotters}
                </Txt>
              </View>
            </View>
          </Press>
        ))}
      </ScrollView>
    </View>
  )
}

export function SpottedFeatureFeed() {
  const { account } = useMobileWallet()
  const colors = useColors()
  const feed = useSpotted()
  const trending = useTrending()
  const quoteFor = useFeedQuotes(feed.data ?? [])
  const profiles = useSeekerProfiles((feed.data ?? []).flatMap((scan) => (scan.wallet ? [scan.wallet] : [])))
  const [selection, setSelection] = useState<Selection>()
  const { top } = useSafeAreaInsets()

  return (
    <View style={{ backgroundColor: colors.bg, flex: 1 }}>
      <FlatList
        contentContainerStyle={{ paddingBottom: DOCK_HEIGHT + 32, paddingHorizontal: 20, paddingTop: top + 12 }}
        data={feed.data ?? []}
        keyExtractor={(scan) => String(scan.id)}
        ListEmptyComponent={
          <Txt style={{ paddingVertical: 32, textAlign: 'center' }} tone={feed.isError ? 'loss' : 'muted'}>
            {feed.isPending
              ? 'Loading what people spotted…'
              : feed.isError
                ? 'Could not load the feed. Pull down to try again.'
                : 'Nothing spotted yet. Be the first: scan something on the Scan tab.'}
          </Txt>
        }
        ListHeaderComponent={
          <View style={{ gap: 6, paddingBottom: 12 }}>
            <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt variant="title">Spotted</Txt>
              <Pill dot tone="mint">
                Live
              </Pill>
            </View>
            <Txt tone="muted">What people are scanning right now.</Txt>
            <View style={{ paddingTop: 10 }}>
              <SessionUiPrompt />
            </View>
            <TrendingStrip items={trending.data ?? []} onPress={(item) => setSelection(toSelection(item))} />
          </View>
        }
        refreshControl={
          <RefreshControl
            colors={[colors.lime]}
            onRefresh={() => {
              void feed.refetch()
              void trending.refetch()
            }}
            progressBackgroundColor={colors.surface}
            refreshing={feed.isRefetching}
            tintColor={colors.lime}
          />
        }
        renderItem={({ index, item }) => (
          <ScanRow
            first={index === 0}
            isMine={!!account && item.wallet === account.address}
            onPress={() => setSelection(toSelection(item))}
            quote={quoteFor(item)}
            profile={item.wallet ? profiles.data?.[item.wallet] : undefined}
            scan={item}
          />
        )}
        showsVerticalScrollIndicator={false}
      />
      {selection ? <ScanUiSheet onClose={() => setSelection(undefined)} record={false} selection={selection} /> : null}
    </View>
  )
}
