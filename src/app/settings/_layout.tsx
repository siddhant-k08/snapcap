import { Stack } from 'expo-router/stack'

import { useColors } from '@/features/ui/colors'

export default function SettingsLayout() {
  const colors = useColors()
  return (
    <Stack
      screenOptions={{
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: colors.bg },
        gestureEnabled: true,
        headerShown: false,
      }}
    />
  )
}
