import { View } from 'react-native'

import { useColors } from '@/features/ui/colors'
import { Press } from '@/features/ui/press'
import { Txt } from '@/features/ui/text'

/** A two- or three-way switch for a view, in the same style as the appearance picker. */
export function Segmented<T extends string>({
  inset,
  onChange,
  options,
  value,
}: {
  /** Sits inside a card, so the track takes the page ground. */
  inset?: boolean
  onChange: (value: T) => void
  options: { label: string; value: T }[]
  value: T
}) {
  const colors = useColors()
  return (
    <View
      accessibilityRole="radiogroup"
      style={{
        backgroundColor: inset ? colors.bg : colors.surface,
        borderRadius: 12,
        flexDirection: 'row',
        gap: 4,
        padding: 3,
      }}
    >
      {options.map((option) => {
        const selected = option.value === value
        return (
          <Press
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            key={option.value}
            onPress={() => onChange(option.value)}
            scale={0.97}
            style={{
              alignItems: 'center',
              backgroundColor: selected ? colors.raised : 'transparent',
              borderRadius: 9,
              flex: 1,
              height: 38,
              justifyContent: 'center',
            }}
          >
            <Txt tone={selected ? 'ink' : 'muted'} variant="label">
              {option.label}
            </Txt>
          </Press>
        )
      })}
    </View>
  )
}
