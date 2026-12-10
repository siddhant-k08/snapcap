import Ionicons from '@expo/vector-icons/Ionicons'
import type { BottomTabBarProps } from 'expo-router/js-tabs'
import type { ComponentProps } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useColors } from '@/features/ui/colors'
import { Press } from '@/features/ui/press'
import { Txt } from '@/features/ui/text'

type IconName = ComponentProps<typeof Ionicons>['name']

const TABS: { icon: [IconName, IconName]; label: string; name: string }[] = [
  { icon: ['wallet', 'wallet-outline'], label: 'Wallet', name: '(wallet)' },
  { icon: ['search', 'search-outline'], label: 'Search', name: 'search' },
  { icon: ['scan', 'scan-outline'], label: 'Scan', name: 'scan' },
  { icon: ['eye', 'eye-outline'], label: 'Spotted', name: 'spotted' },
  { icon: ['settings', 'settings-outline'], label: 'Settings', name: 'settings' },
]

/** A floating dock. Scan is the centre key, since pointing the phone at things is the whole app. */
export function ShellUiDock({ emitter, navigateToTab, state }: BottomTabBarProps) {
  const colors = useColors()
  const { bottom } = useSafeAreaInsets()
  const current = state.routes[state.index]?.name

  return (
    <View
      pointerEvents="box-none"
      style={{ bottom: Math.max(bottom, 12) + 4, left: 16, position: 'absolute', right: 16 }}
    >
      <View
        style={{
          alignItems: 'center',
          backgroundColor: colors.surface,
          borderColor: colors.line,
          borderRadius: 34,
          borderWidth: 1,
          elevation: 12,
          flexDirection: 'row',
          height: 68,
          paddingHorizontal: 8,
          shadowColor: '#000',
          shadowOffset: { height: 8, width: 0 },
          shadowOpacity: 0.3,
          shadowRadius: 16,
        }}
      >
        {TABS.map((tab) => {
          const focused = current === tab.name
          const isScan = tab.name === 'scan'
          const color = focused ? colors.ink : colors.muted

          return (
            <Press
              accessibilityLabel={isScan && focused ? 'Snap a photo to find its market' : tab.label}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              key={tab.name}
              onPress={() => {
                const target = state.routes.find((route) => route.name === tab.name)
                if (!target) return
                const event = emitter.emit({ canPreventDefault: true, target: target.key, type: 'tabPress' })
                if (!focused && !event.defaultPrevented) navigateToTab(target.key)
              }}
              scale={isScan ? 0.92 : 0.94}
              style={{ alignItems: 'center', flex: 1, justifyContent: 'center' }}
            >
              {isScan ? (
                // On the Scan tab the key becomes the shutter: the scanner listens for this press.
                <View
                  style={{
                    alignItems: 'center',
                    backgroundColor: colors.lime,
                    borderColor: focused ? colors.ink : colors.lime,
                    borderRadius: 30,
                    borderWidth: 3,
                    height: 58,
                    justifyContent: 'center',
                    width: 58,
                  }}
                >
                  <Ionicons color={colors.onLime} name={focused ? 'aperture' : tab.icon[0]} size={focused ? 28 : 26} />
                </View>
              ) : (
                <View style={{ alignItems: 'center', gap: 3 }}>
                  <Ionicons color={color} name={focused ? tab.icon[0] : tab.icon[1]} size={22} />
                  <Txt style={{ color, fontSize: 11 }} variant="caption">
                    {tab.label}
                  </Txt>
                </View>
              )}
            </Press>
          )
        })}
      </View>
    </View>
  )
}
