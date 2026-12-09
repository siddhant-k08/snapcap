import type { ReactNode } from 'react'
import { RefreshControl, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useColors } from '@/features/ui/colors'

export const DOCK_HEIGHT = 92

/** Every tab screen: safe area on top, room for the floating dock at the bottom, one 20px gutter. */
export function Screen({
  children,
  onRefresh,
  refreshing = false,
}: {
  children: ReactNode
  onRefresh?: () => void
  refreshing?: boolean
}) {
  const colors = useColors()
  const { top } = useSafeAreaInsets()

  return (
    <View style={{ backgroundColor: colors.bg, flex: 1 }}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          gap: 20,
          paddingBottom: DOCK_HEIGHT + 32,
          paddingHorizontal: 20,
          paddingTop: top + 12,
        }}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              colors={[colors.lime]}
              onRefresh={onRefresh}
              progressBackgroundColor={colors.surface}
              refreshing={refreshing}
              tintColor={colors.lime}
            />
          ) : undefined
        }
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </View>
  )
}

export function Card({ children, padded = true }: { children: ReactNode; padded?: boolean }) {
  const colors = useColors()
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderColor: colors.line,
        borderRadius: 24,
        borderWidth: 1,
        overflow: 'hidden',
        padding: padded ? 18 : 0,
      }}
    >
      {children}
    </View>
  )
}
