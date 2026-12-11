import { useState } from 'react'
import { TextInput, View } from 'react-native'

import { parseSearch } from '@/features/friends/search'
import { findPerson, type Found } from '@/features/friends/use-friends'
import { Button } from '@/features/ui/button'
import { FONT, useColors } from '@/features/ui/colors'
import { Sheet } from '@/features/ui/sheet'
import { Txt } from '@/features/ui/text'

import { PersonRow } from './person-row'
import { friendlyMessage } from '@/features/core/errors'

/** Find someone by .skr name or wallet address, then follow them or open their profile. */
export function AddFriendSheet({
  onClose,
  onOpenProfile,
}: {
  onClose: () => void
  onOpenProfile: (wallet: string) => void
}) {
  const colors = useColors()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [found, setFound] = useState<Found>()

  async function search() {
    const parsed = parseSearch(text)
    setFound(undefined)
    if ('error' in parsed) return setError(parsed.error)
    setError(undefined)
    setBusy(true)
    try {
      setFound(await findPerson(parsed))
    } catch (cause) {
      setError(friendlyMessage(cause, 'Could not find that person.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet onClose={onClose}>
      <Txt variant="title">Find a friend</Txt>
      <Txt tone="muted">Type a .skr name or paste a wallet address.</Txt>
      <View
        style={{
          backgroundColor: colors.bg,
          borderColor: error ? colors.loss : colors.line,
          borderRadius: 16,
          borderWidth: 1,
          height: 52,
          justifyContent: 'center',
          paddingHorizontal: 16,
        }}
      >
        <TextInput
          accessibilityLabel=".skr name or wallet address"
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
          onChangeText={(value) => {
            setText(value)
            setError(undefined)
            setFound(undefined)
          }}
          onSubmitEditing={() => void search()}
          placeholder="alice.skr"
          placeholderTextColor={colors.faint}
          returnKeyType="search"
          style={{ color: colors.ink, fontFamily: FONT.medium, fontSize: 15, padding: 0 }}
          value={text}
        />
      </View>
      {error ? (
        <Txt tone="loss" variant="small">
          {error}
        </Txt>
      ) : null}
      <Button busy={busy} label="Find" onPress={() => void search()} />
      {found ? (
        <PersonRow name={found.name} onPress={() => onOpenProfile(found.address)} wallet={found.address} />
      ) : null}
    </Sheet>
  )
}
