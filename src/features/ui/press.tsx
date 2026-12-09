import type { ReactNode } from 'react'
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)

/** Anything pressable: it sinks slightly under the finger and springs back, so taps always feel heard. */
export function Press({
  children,
  disabled,
  onPressIn,
  onPressOut,
  scale = 0.97,
  style,
  ...rest
}: Omit<PressableProps, 'style'> & { children?: ReactNode; scale?: number; style?: StyleProp<ViewStyle> }) {
  const value = useSharedValue(1)
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: value.value }] }))

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={(event) => {
        value.set(withTiming(scale, { duration: 110, easing: EASE_OUT }))
        onPressIn?.(event)
      }}
      onPressOut={(event) => {
        value.set(withTiming(1, { duration: 160, easing: EASE_OUT }))
        onPressOut?.(event)
      }}
      style={[animated, style]}
    >
      {children}
    </AnimatedPressable>
  )
}
