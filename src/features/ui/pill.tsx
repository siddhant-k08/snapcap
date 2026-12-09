import type { ReactNode } from 'react'
import { View } from 'react-native'

import { useColors } from '@/features/ui/colors'
import { Txt } from '@/features/ui/text'

type PillTone = 'lime' | 'loss' | 'mint' | 'muted' | 'warn'

/** A small status chip: a dot and a word. */
export function Pill({
  accessibilityLabel,
  align = 'flex-start',
  children,
  dot,
  tone = 'muted',
}: {
  accessibilityLabel?: string
  align?: 'center' | 'flex-end' | 'flex-start'
  children: ReactNode
  dot?: boolean
  tone?: PillTone
}) {
  const colors = useColors()
  const color = colors[tone === 'muted' ? 'muted' : tone]

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      style={{
        alignItems: 'center',
        alignSelf: align,
        borderColor: colors.line,
        borderRadius: 999,
        borderWidth: 1,
        flexDirection: 'row',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 4,
      }}
    >
      {dot ? <View style={{ backgroundColor: color, borderRadius: 3, height: 6, width: 6 }} /> : null}
      <Txt style={{ color }} variant="caption">
        {children}
      </Txt>
    </View>
  )
}
