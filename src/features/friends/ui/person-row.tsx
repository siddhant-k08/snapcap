import { View } from 'react-native'

import { useFollows } from '@/features/friends/use-friends'
import { useSeekerProfiles } from '@/features/seeker/use-seeker'
import { Avatar } from '@/features/ui/avatar'
import { Button } from '@/features/ui/button'
import { Pill } from '@/features/ui/pill'
import { Press } from '@/features/ui/press'
import { Txt } from '@/features/ui/text'

const short = (wallet: string) => `${wallet.slice(0, 4)}…${wallet.slice(-4)}`

/** Initials for a person with no picture: the first letters of their .skr name, else of their address. */
export const initials = (wallet: string, name?: string | null) => (name ?? wallet).slice(0, 2).toUpperCase()

/** Someone to follow or open: their .skr name beside their short address, a Seeker badge, and a Follow button. */
export function PersonRow({
  detail,
  name,
  onPress,
  wallet,
}: {
  /** A line under the name, such as "12 spots today". */
  detail?: string
  /** A name already known, such as from a search. Otherwise it is looked up. */
  name?: string
  onPress: () => void
  wallet: string
}) {
  const { follow, following, me, unfollow } = useFollows()
  const profile = useSeekerProfiles([wallet]).data?.[wallet]
  const skr = name ?? profile?.skr
  const isMe = wallet === me
  const isFollowing = following(wallet)

  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12, paddingVertical: 10 }}>
      <Press
        accessibilityLabel={`Open ${skr ?? short(wallet)}'s profile`}
        accessibilityRole="button"
        onPress={onPress}
        scale={0.985}
        style={{ alignItems: 'center', flex: 1, flexDirection: 'row', gap: 12 }}
      >
        <Avatar size={42} symbol={initials(wallet, skr)} />
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
            <Txt numberOfLines={1} style={{ flexShrink: 1 }} variant="label">
              {skr ?? short(wallet)}
            </Txt>
            {profile?.sgt ? <Pill tone="lime">Seeker</Pill> : null}
          </View>
          <Txt numberOfLines={1} tone="muted" variant="caption">
            {[skr ? short(wallet) : null, detail].filter(Boolean).join(' · ') || ' '}
          </Txt>
        </View>
      </Press>
      {isMe ? (
        <Txt tone="muted" variant="caption">
          You
        </Txt>
      ) : (
        <View style={{ minWidth: 104 }}>
          <Button
            compact
            label={isFollowing ? 'Following' : 'Follow'}
            onPress={() => (isFollowing ? unfollow(wallet) : follow(wallet))}
            variant={isFollowing ? 'secondary' : 'primary'}
          />
        </View>
      )}
    </View>
  )
}
