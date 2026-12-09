import type { ReactNode } from 'react'
import { Text, type TextProps, type TextStyle } from 'react-native'

import { type Colors, FONT, useColors } from '@/features/ui/colors'

const VARIANTS = {
  body: { fontFamily: FONT.regular, fontSize: 16, lineHeight: 23 },
  caption: { fontFamily: FONT.regular, fontSize: 12, lineHeight: 16 },
  display: { fontFamily: FONT.display, fontSize: 38, letterSpacing: -1.2, lineHeight: 40 },
  heading: { fontFamily: FONT.semibold, fontSize: 20, letterSpacing: -0.3, lineHeight: 26 },
  label: { fontFamily: FONT.semibold, fontSize: 14, lineHeight: 18 },
  mono: { fontFamily: FONT.mono, fontSize: 15, lineHeight: 20 },
  monoLarge: { fontFamily: FONT.monoBold, fontSize: 34, letterSpacing: -1, lineHeight: 40 },
  small: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 19 },
  title: { fontFamily: FONT.display, fontSize: 28, letterSpacing: -0.8, lineHeight: 32 },
} satisfies Record<string, TextStyle>

export type Variant = keyof typeof VARIANTS
export type Tone = 'faint' | 'gain' | 'ink' | 'lime' | 'loss' | 'mint' | 'muted' | 'onLime' | 'warn'

/** The only text component the screens use, so type stays on one scale. */
export function Txt({
  children,
  style,
  tone = 'ink',
  variant = 'body',
  ...rest
}: TextProps & { children?: ReactNode; tone?: Tone; variant?: Variant }) {
  const colors = useColors()
  return (
    <Text
      {...rest}
      style={[VARIANTS[variant], { color: tone === 'lime' ? colors.limeText : colors[tone as keyof Colors] }, style]}
    >
      {children}
    </Text>
  )
}
