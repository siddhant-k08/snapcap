import type { ReactNode } from 'react'
import { AppState, View } from 'react-native'
import Animated, { Easing, FadeInDown, ReduceMotion } from 'react-native-reanimated'

/**
 * One entrance when a screen first appears, in a short stagger. Only for first-run screens, never on scroll or on
 * a screen people revisit. Content that mounts while the app is in the background (returning from a wallet) is shown
 * as is: a layout animation started there can stay stuck at zero opacity.
 */
export function Reveal({ children, index = 0 }: { children: ReactNode; index?: number }) {
  if (AppState.currentState !== 'active') return <View>{children}</View>
  return (
    <Animated.View
      entering={FadeInDown.delay(index * 70)
        .duration(320)
        .easing(Easing.bezier(0.23, 1, 0.32, 1))
        .reduceMotion(ReduceMotion.System)}
    >
      {children}
    </Animated.View>
  )
}
