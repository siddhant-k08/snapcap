import type { ReactNode } from 'react'
import { View, type ViewStyle } from 'react-native'

const ARM = 14
const STROKE = 2.5

/** The viewfinder corners from the mark, framing whatever matters most on a screen. */
export function Brackets({ children, color, inset = 0 }: { children: ReactNode; color: string; inset?: number }) {
  const corner = (style: ViewStyle) => (
    <View pointerEvents="none" style={[{ borderColor: color, height: ARM, position: 'absolute', width: ARM }, style]} />
  )
  return (
    <View>
      {children}
      {corner({ borderLeftWidth: STROKE, borderTopLeftRadius: 6, borderTopWidth: STROKE, left: inset, top: inset })}
      {corner({ borderRightWidth: STROKE, borderTopRightRadius: 6, borderTopWidth: STROKE, right: inset, top: inset })}
      {corner({
        borderBottomLeftRadius: 6,
        borderBottomWidth: STROKE,
        borderLeftWidth: STROKE,
        bottom: inset,
        left: inset,
      })}
      {corner({
        borderBottomRightRadius: 6,
        borderBottomWidth: STROKE,
        borderRightWidth: STROKE,
        bottom: inset,
        right: inset,
      })}
    </View>
  )
}
