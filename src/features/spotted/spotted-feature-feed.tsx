import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useState } from 'react'
import { FlatList, RefreshControl, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { type Scan, toSelection, useSpotted } from '@/features/market/data-access/use-spotted'
import { timeAgo } from '@/features/market/portfolio'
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
  scan,
}: {
  first: boolean
  isMine: boolean
  onPress: () => void
  profile: SeekerProfile | undefined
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
      {profile?.sgt ? (
        <Pill accessibilityLabel="Seeker owner" tone="lime">
          Seeker
        </Pill>
      ) : null}
    </Press>
  )
}

export function SpottedFeatureFeed() {
  const { account } = useMobileWallet()
  const colors = useColors()
  const feed = useSpotted()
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
          </View>
        }
        refreshControl={
          <RefreshControl
            colors={[colors.lime]}
            onRefresh={() => void feed.refetch()}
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
