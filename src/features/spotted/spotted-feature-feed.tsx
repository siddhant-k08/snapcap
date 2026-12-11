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
import { AddFriendSheet } from '@/features/friends/ui/add-friend-sheet'
import { PersonRow } from '@/features/friends/ui/person-row'
import { ProfileSheet } from '@/features/friends/ui/profile-sheet'
import { useActiveScanners, useFollows, useFriendsSpots } from '@/features/friends/use-friends'
import { useSeekerProfiles } from '@/features/seeker/use-seeker'
import { SessionUiPrompt } from '@/features/session/session-ui-prompt'
import { type SeekerProfile, whoLabel } from '@/features/seeker/who'
import { Avatar } from '@/features/ui/avatar'
import { FONT, useColors } from '@/features/ui/colors'
import { Pill } from '@/features/ui/pill'
import { Press } from '@/features/ui/press'
import { DOCK_HEIGHT } from '@/features/ui/screen'
import { useFeedQuotes } from '@/features/spotted/use-feed-quotes'
import { type Trending, useTrending } from '@/features/spotted/use-trending'
import { Button } from '@/features/ui/button'
import { Segmented } from '@/features/ui/segmented'
import { Txt } from '@/features/ui/text'
import { useWallet } from '@/features/wallet/data-access/use-wallet'

const HOW: Record<Scan['kind'], string> = {
  address: 'from an address',
  asset: 'in the real world',
  name: 'by name',
  ticker: 'by ticker',
}

function ScanRow({
  first,
  isMine,
  onPerson,
  onPress,
  profile,
  quote,
  scan,
}: {
  first: boolean
  isMine: boolean
  /** Opens the spotter's profile. */
  onPerson: () => void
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
          <Txt
            accessibilityRole="button"
            onPress={onPerson}
            tone="ink"
            variant="caption"
            style={{ fontFamily: FONT.semibold }}
          >
            {who}
          </Txt>
          {` spotted it ${HOW[scan.kind]}, ${timeAgo(scan.created_at)}`}
        </Txt>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        {formatChange(quote?.change24h) ? (
          <Txt tone={(quote?.change24h ?? 0) >= 0 ? 'gain' : 'loss'} style={{ fontSize: 13 }} variant="mono">
            {formatChange(quote?.change24h)}
          </Txt>
        ) : null}
        {profile?.sgt ? (
          <Pill accessibilityLabel="Seeker owner" tone="ink">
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
              borderColor: index === 0 ? colors.accent : colors.line,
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

/** Friends view before anyone is followed: how it works, and people worth following right now. */
function FriendsEmpty({
  onFind,
  onOpenProfile,
  signedIn,
}: {
  onFind: () => void
  onOpenProfile: (wallet: string) => void
  signedIn: boolean
}) {
  const { me } = useFollows()
  const active = useActiveScanners()
  const people = (active.data ?? []).filter((person) => person.wallet !== me).slice(0, 5)

  return (
    <View style={{ gap: 12, paddingTop: 8 }}>
      <Txt variant="heading">Follow people to see their spots here</Txt>
      <Txt tone="muted">
        {signedIn
          ? 'Their finds show up the moment they scan something. Start with whoever is spotting the most right now, or search for someone you know.'
          : 'Sign in on the Wallet tab first, then follow the people you want to see.'}
      </Txt>
      {signedIn ? <Button label="Find a friend" onPress={onFind} variant="secondary" /> : null}
      {signedIn && people.length ? (
        <View style={{ paddingTop: 8 }}>
          <Txt tone="muted" variant="label">
            Most active today
          </Txt>
          {people.map((person) => (
            <PersonRow
              detail={`${person.spots} ${person.spots === 1 ? 'spot' : 'spots'} today`}
              key={person.wallet}
              onPress={() => onOpenProfile(person.wallet)}
              wallet={person.wallet}
            />
          ))}
        </View>
      ) : null}
    </View>
  )
}

export function SpottedFeatureFeed() {
  const { account } = useWallet()
  const colors = useColors()
  const friends = useFollows()
  const [chosen, setChosen] = useState<'friends' | 'global'>()
  // Friends opens first once you follow anyone; Global until then.
  const view = chosen ?? (friends.list.length ? 'friends' : 'global')
  const everyone = useSpotted()
  const friendSpots = useFriendsSpots(friends.list)
  const trending = useTrending()
  const showing = view === 'friends' ? friendSpots : everyone
  const data = view === 'friends' ? (friendSpots.data ?? []) : (everyone.data ?? [])
  const quoteFor = useFeedQuotes(data)
  const profiles = useSeekerProfiles(data.flatMap((scan) => (scan.wallet ? [scan.wallet] : [])))
  const [selection, setSelection] = useState<Selection>()
  const [profile, setProfile] = useState<string>()
  const [adding, setAdding] = useState(false)
  const { top } = useSafeAreaInsets()
  const noFriends = view === 'friends' && friends.list.length === 0

  return (
    <View style={{ backgroundColor: colors.bg, flex: 1 }}>
      <FlatList
        contentContainerStyle={{ paddingBottom: DOCK_HEIGHT + 32, paddingHorizontal: 20, paddingTop: top + 12 }}
        data={data}
        keyExtractor={(scan) => String(scan.id)}
        ListEmptyComponent={
          noFriends ? (
            <FriendsEmpty onFind={() => setAdding(true)} onOpenProfile={setProfile} signedIn={!!friends.me} />
          ) : (
            <Txt style={{ paddingVertical: 32, textAlign: 'center' }} tone={showing.isError ? 'loss' : 'muted'}>
              {showing.isPending
                ? view === 'friends'
                  ? 'Loading your friends’ spots…'
                  : 'Loading what people spotted…'
                : showing.isError
                  ? 'Could not load the feed. Pull down to try again.'
                  : view === 'friends'
                    ? 'None of your friends have spotted anything yet.'
                    : 'Nothing spotted yet. Be the first: scan something on the Scan tab.'}
            </Txt>
          )
        }
        ListHeaderComponent={
          <View style={{ gap: 6, paddingBottom: 12 }}>
            <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt variant="title">Spotted</Txt>
              <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12 }}>
                <Pill dot tone="gain">
                  Live
                </Pill>
              </View>
            </View>
            <Txt tone="muted">
              {view === 'friends' ? 'What your friends are scanning.' : 'What people are scanning right now.'}
            </Txt>
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10, paddingTop: 8 }}>
              <View style={{ flex: 1 }}>
                <Segmented
                  onChange={setChosen}
                  options={[
                    { label: 'Friends', value: 'friends' },
                    { label: 'Global', value: 'global' },
                  ]}
                  value={view}
                />
              </View>
              <Press
                accessibilityLabel="Find a friend"
                accessibilityRole="button"
                onPress={() => setAdding(true)}
                style={{
                  alignItems: 'center',
                  backgroundColor: colors.raised,
                  borderRadius: 16,
                  height: 46,
                  justifyContent: 'center',
                  width: 46,
                }}
              >
                <Ionicons color={colors.ink} name="person-add-outline" size={20} />
              </Press>
            </View>
            <View style={{ paddingTop: 10 }}>
              <SessionUiPrompt />
            </View>
            {view === 'global' ? (
              <TrendingStrip items={trending.data ?? []} onPress={(item) => setSelection(toSelection(item))} />
            ) : null}
          </View>
        }
        refreshControl={
          <RefreshControl
            colors={[colors.accent]}
            onRefresh={() => {
              void showing.refetch()
              void trending.refetch()
            }}
            progressBackgroundColor={colors.surface}
            refreshing={showing.isRefetching}
            tintColor={colors.accent}
          />
        }
        renderItem={({ index, item }) => (
          <ScanRow
            first={index === 0}
            isMine={!!account && item.wallet === account.address}
            onPerson={() => item.wallet && setProfile(item.wallet)}
            onPress={() => setSelection(toSelection(item))}
            profile={item.wallet ? profiles.data?.[item.wallet] : undefined}
            quote={quoteFor(item)}
            scan={item}
          />
        )}
        showsVerticalScrollIndicator={false}
      />
      {selection ? <ScanUiSheet onClose={() => setSelection(undefined)} record={false} selection={selection} /> : null}
      {profile ? (
        <ProfileSheet
          onClose={() => setProfile(undefined)}
          onSelect={(next) => {
            setProfile(undefined)
            setSelection(next)
          }}
          wallet={profile}
        />
      ) : null}
      {adding ? (
        <AddFriendSheet
          onClose={() => setAdding(false)}
          onOpenProfile={(wallet) => {
            setAdding(false)
            setProfile(wallet)
          }}
        />
      ) : null}
    </View>
  )
}
