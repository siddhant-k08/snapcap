import type { ReactNode } from 'react'
import { ActivityIndicator, View } from 'react-native'

import { useColors } from '@/features/ui/colors'
import { Press } from '@/features/ui/press'
import { Txt } from '@/features/ui/text'

export function Button({
  busy,
  compact,
  disabled,
  icon,
  label,
  onPress,
  size = 'md',
  variant = 'primary',
}: {
  busy?: boolean
  /** Smaller, for a button beside other content in a row. */
  compact?: boolean
  disabled?: boolean
  icon?: ReactNode
  label: string
  onPress: () => void
  size?: 'lg' | 'md'
  variant?: 'ghost' | 'primary' | 'secondary'
}) {
  const colors = useColors()
  const fill = variant === 'primary' ? colors.accent : variant === 'secondary' ? colors.raised : 'transparent'
  const tone = variant === 'primary' ? 'onAccent' : variant === 'ghost' ? 'muted' : 'ink'
  const height = size === 'lg' ? 58 : compact ? 40 : 46

  return (
    <Press
      accessibilityRole="button"
      accessibilityState={{ busy, disabled }}
      disabled={disabled || busy}
      onPress={onPress}
      style={{
        alignItems: 'center',
        backgroundColor: fill,
        borderRadius: size === 'lg' ? 14 : 12,
        flexDirection: 'row',
        gap: 10,
        height,
        justifyContent: 'center',
        opacity: disabled ? 0.45 : 1,
        paddingHorizontal: compact ? 14 : 24,
      }}
    >
      {busy ? <ActivityIndicator color={variant === 'primary' ? colors.onAccent : colors.ink} size="small" /> : icon}
      <View>
        <Txt numberOfLines={1} style={{ fontSize: size === 'lg' ? 18 : 15 }} tone={tone} variant="label">
          {label}
        </Txt>
      </View>
    </Press>
  )
}
