import { Image, View } from 'react-native'

import { useColors } from '@/features/ui/colors'
import { Txt } from '@/features/ui/text'

export function Avatar({ image, size = 40, symbol }: { image?: string | null; size?: number; symbol: string }) {
  const colors = useColors()
  const frame = { borderRadius: size / 2, height: size, width: size }

  return image ? (
    <Image source={{ uri: image }} style={[frame, { backgroundColor: colors.raised }]} />
  ) : (
    <View style={[frame, { alignItems: 'center', backgroundColor: colors.raised, justifyContent: 'center' }]}>
      <Txt style={{ fontSize: size * 0.34 }} tone="muted" variant="label">
        {symbol.slice(0, 3).toUpperCase()}
      </Txt>
    </View>
  )
}
