import Ionicons from '@expo/vector-icons/Ionicons'
import { View } from 'react-native'

import { plural } from '@/features/scan/ui/format'
import { useSession } from '@/features/session/use-session'
import { Button } from '@/features/ui/button'
import { useColors } from '@/features/ui/colors'
import { Txt } from '@/features/ui/text'

/** Asks a signed-in wallet without a session to verify, once, at the moment it matters. */
export function SessionUiPrompt() {
  const colors = useColors()
  const { error, queued, verified, verify, verifying, wallet } = useSession()
  if (!wallet || verified) return null

  return (
    <View
      style={{
        backgroundColor: colors.limeWash,
        borderColor: colors.line,
        borderRadius: 22,
        borderWidth: 1,
        gap: 10,
        marginBottom: 14,
        padding: 16,
      }}
    >
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10 }}>
        <Ionicons color={colors.limeText} name="shield-checkmark-outline" size={22} />
        <Txt style={{ flex: 1 }} variant="label">
          Verify your wallet so friends see your spots
        </Txt>
      </View>
      <Txt tone="muted" variant="small">
        {queued
          ? `${plural(queued, 'spot')} waiting to post. One approval in your wallet sends them.`
          : 'One approval in your wallet proves your spots are really yours.'}
      </Txt>
      <Button busy={verifying} label="Verify wallet" onPress={() => void verify()} size="md" />
      {error ? (
        <Txt tone="loss" variant="small">
          {error}
        </Txt>
      ) : null}
    </View>
  )
}
