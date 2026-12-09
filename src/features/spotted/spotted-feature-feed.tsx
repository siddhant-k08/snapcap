import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useState } from 'react'
import { FlatList, Image, Pressable, RefreshControl, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { type Scan, toSelection, useSpotted } from '@/features/market/data-access/use-spotted'
import { timeAgo } from '@/features/market/portfolio'
import type { Selection } from '@/features/scan/ui/scan-ui-label'
import { ScanUiSheet } from '@/features/scan/ui/scan-ui-sheet'
import { useSeekerProfiles } from '@/features/seeker/use-seeker'
import { type SeekerProfile, whoLabel } from '@/features/seeker/who'

const HOW: Record<Scan['kind'], string> = {
  address: 'from an address',
  asset: 'in the real world',
  name: 'by name',
  ticker: 'by ticker',
}

function ScanRow({
  isMine,
  onPress,
  profile,
  scan,
}: {
  isMine: boolean
  onPress: () => void
  profile: SeekerProfile | undefined
  scan: Scan
}) {
  const who = whoLabel({ isMine, profile, wallet: scan.wallet })

  return (
    <Pressable
      accessibilityRole="button"
      className="flex-row items-center gap-3 px-4 py-3 active:opacity-60"
      onPress={onPress}
    >
      {scan.image ? (
        <Image source={{ uri: scan.image }} style={{ borderRadius: 18, height: 36, width: 36 }} />
      ) : (
        <View
          className="items-center justify-center"
          style={{ backgroundColor: '#e5e5e5', borderRadius: 18, height: 36, width: 36 }}
        >
          <Text className="text-sm font-bold text-neutral-600">{scan.symbol.slice(0, 2)}</Text>
        </View>
      )}
      <View className="flex-1">
        <Text className="text-base font-semibold text-neutral-900 dark:text-white" numberOfLines={1}>
          {scan.symbol} · {scan.name}
        </Text>
        <Text className="text-sm text-neutral-500" numberOfLines={1}>
          {`${who} spotted it ${HOW[scan.kind]} · ${timeAgo(scan.created_at)}`}
        </Text>
      </View>
      {profile?.sgt ? (
        <Text
          accessibilityLabel="Seeker owner"
          className="overflow-hidden rounded-full px-2 py-0.5 text-xs font-bold text-white"
          style={{ backgroundColor: '#16a34a' }}
        >
          Seeker
        </Text>
      ) : null}
    </Pressable>
  )
}

export function SpottedFeatureFeed() {
  const { account } = useMobileWallet()
  const feed = useSpotted()
  const profiles = useSeekerProfiles((feed.data ?? []).flatMap((scan) => (scan.wallet ? [scan.wallet] : [])))
  const [selection, setSelection] = useState<Selection>()
  const { top } = useSafeAreaInsets()

  return (
    <View className="flex-1 bg-white dark:bg-black" style={{ paddingTop: top }}>
      <FlatList
        data={feed.data ?? []}
        keyExtractor={(scan) => String(scan.id)}
        ListHeaderComponent={
          <View className="gap-1 px-4 pb-2 pt-4">
            <Text className="font-bold text-neutral-900 dark:text-white" style={{ fontSize: 28, lineHeight: 34 }}>
              Spotted
            </Text>
            <Text className="text-base text-neutral-500">What people are scanning right now.</Text>
          </View>
        }
        ListEmptyComponent={
          <Text className="p-6 text-center text-base text-neutral-500">
            {feed.isPending
              ? 'Loading what people spotted…'
              : feed.isError
                ? 'Could not load the feed. Pull to try again.'
                : 'Nothing spotted yet. Scan something on the Scan tab.'}
          </Text>
        }
        refreshControl={<RefreshControl onRefresh={() => void feed.refetch()} refreshing={feed.isRefetching} />}
        renderItem={({ item }) => (
          <ScanRow
            isMine={!!account && item.wallet === account.address}
            onPress={() => setSelection(toSelection(item))}
            profile={item.wallet ? profiles.data?.[item.wallet] : undefined}
            scan={item}
          />
        )}
      />
      {selection ? <ScanUiSheet onClose={() => setSelection(undefined)} record={false} selection={selection} /> : null}
    </View>
  )
}
