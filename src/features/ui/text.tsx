import type { ReactNode } from 'react'
import { Text, type TextProps, type TextStyle } from 'react-native'

import { type Colors, FONT, useColors } from '@/features/ui/colors'

const NUMBERS: TextStyle['fontVariant'] = ['tabular-nums']

const VARIANTS = {
  body: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: FONT.regular, fontSize: 12, lineHeight: 16 },
  display: { fontFamily: FONT.semibold, fontSize: 40, letterSpacing: -1.4, lineHeight: 44 },
  heading: { fontFamily: FONT.semibold, fontSize: 18, letterSpacing: -0.2, lineHeight: 24 },
  label: { fontFamily: FONT.semibold, fontSize: 15, lineHeight: 20 },
  mono: { fontFamily: FONT.medium, fontSize: 15, fontVariant: NUMBERS, lineHeight: 20 },
  monoLarge: { fontFamily: FONT.semibold, fontSize: 56, fontVariant: NUMBERS, letterSpacing: -2.5, lineHeight: 62 },
  small: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 19 },
  title: { fontFamily: FONT.semibold, fontSize: 28, letterSpacing: -0.8, lineHeight: 32 },
} satisfies Record<string, TextStyle>

export type Variant = keyof typeof VARIANTS
/** `link` is ink with an underline: the accent is kept for buttons. */
export type Tone = 'faint' | 'gain' | 'ink' | 'link' | 'loss' | 'muted' | 'onAccent' | 'warn'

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
      style={[
        VARIANTS[variant],
        tone === 'link'
          ? { color: colors.ink, textDecorationLine: 'underline' }
          : { color: colors[tone as keyof Colors] },
        style,
      ]}
    >
      {children}
    </Text>
  )
}
