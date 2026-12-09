import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import { View } from 'react-native'

import { useColors } from '@/features/ui/colors'
import { Press } from '@/features/ui/press'
import { Txt } from '@/features/ui/text'

/** Screen title. A `back` header is for screens pushed on top of a tab. */
export function Header({ back, subtitle, title }: { back?: boolean; subtitle?: string; title: string }) {
  const router = useRouter()
  const colors = useColors()

  return (
    <View style={{ gap: 6 }}>
      {back ? (
        <Press
          accessibilityLabel="Go back"
          accessibilityRole="button"
          hitSlop={12}
          onPress={() => router.back()}
          style={{ alignItems: 'center', alignSelf: 'flex-start', flexDirection: 'row', gap: 2, marginLeft: -6 }}
        >
          <Ionicons color={colors.muted} name="chevron-back" size={22} />
          <Txt tone="muted" variant="label">
            Back
          </Txt>
        </Press>
      ) : null}
      <Txt variant="title">{title}</Txt>
      {subtitle ? <Txt tone="muted">{subtitle}</Txt> : null}
    </View>
  )
}
