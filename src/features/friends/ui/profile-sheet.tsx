import { View } from 'react-native'

import { useFollows, useWalletSpots } from '@/features/friends/use-friends'
import { toSelection } from '@/features/market/data-access/use-spotted'
import { timeAgo } from '@/features/market/portfolio'
import type { Selection } from '@/features/scan/ui/scan-ui-label'
import { useSeekerProfiles } from '@/features/seeker/use-seeker'
import { Avatar } from '@/features/ui/avatar'
import { Button } from '@/features/ui/button'
import { Pill } from '@/features/ui/pill'
import { Press } from '@/features/ui/press'
import { Sheet } from '@/features/ui/sheet'
import { Txt } from '@/features/ui/text'

import { initials } from './person-row'

const short = (wallet: string) => `${wallet.slice(0, 4)}…${wallet.slice(-4)}`

/** One person: who they are, a Follow button, and what they spotted lately. Your own profile has no button. */
export function ProfileSheet({
  onClose,
  onSelect,
  wallet,
}: {
  onClose: () => void
  /** Opens a spot's token. The caller closes the profile first, so only one sheet is up at a time. */
  onSelect: (selection: Selection) => void
  wallet: string
}) {
  const { follow, following, me, unfollow } = useFollows()
  const profile = useSeekerProfiles([wallet]).data?.[wallet]
  const spots = useWalletSpots(wallet)
  const isMe = wallet === me
  const isFollowing = following(wallet)

  return (
    <Sheet onClose={onClose}>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 14 }}>
        <Avatar size={56} symbol={initials(wallet, profile?.skr)} />
        <View style={{ flex: 1, gap: 4 }}>
          <Txt numberOfLines={1} variant="title">
            {isMe ? 'You' : (profile?.skr ?? short(wallet))}
          </Txt>
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
            {isMe || profile?.skr ? (
              <Txt tone="muted" variant="mono" style={{ fontSize: 13 }}>
                {isMe && profile?.skr ? `${profile.skr} · ${short(wallet)}` : short(wallet)}
              </Txt>
            ) : null}
            {profile?.sgt ? <Pill tone="lime">Seeker</Pill> : null}
          </View>
        </View>
      </View>

      {isMe ? null : (
        <Button
          label={isFollowing ? 'Following' : 'Follow'}
          onPress={() => (isFollowing ? unfollow(wallet) : follow(wallet))}
          variant={isFollowing ? 'secondary' : 'primary'}
        />
      )}

      <Txt style={{ paddingTop: 6 }} variant="heading">
        {isMe ? 'Your recent spots' : 'Recent spots'}
      </Txt>
      {spots.isPending ? (
        <Txt tone="muted">Loading…</Txt>
      ) : spots.isError ? (
        <Txt tone="loss">Could not load spots. Close this and try again.</Txt>
      ) : !spots.data?.length ? (
        <Txt tone="muted">{isMe ? 'Nothing yet. Scan something and it shows up here.' : 'No verified spots yet.'}</Txt>
      ) : (
        <View>
          {spots.data.map((spot) => (
            <Press
              accessibilityRole="button"
              key={spot.id}
              onPress={() => onSelect(toSelection(spot))}
              scale={0.985}
              style={{
                alignItems: 'center',
                flexDirection: 'row',
                gap: 12,
                paddingVertical: 10,
              }}
            >
              <Avatar image={spot.image} size={36} symbol={spot.symbol} />
              <View style={{ flex: 1 }}>
                <Txt variant="label">{spot.symbol}</Txt>
                <Txt numberOfLines={1} tone="muted" variant="caption">
                  {`${spot.name}, ${timeAgo(spot.created_at)}`}
                </Txt>
              </View>
            </Press>
          ))}
        </View>
      )}
    </Sheet>
  )
}
