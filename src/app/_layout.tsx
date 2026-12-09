import '../global.css'

import Ionicons from '@expo/vector-icons/Ionicons'
import { Tabs } from 'expo-router/js-tabs'
import { ShareIntentProvider } from 'expo-share-intent'

import { AppProviders } from '@/features/core/data-access/app-providers'
import { ScanFeatureShareIntake } from '@/features/scan/scan-feature-share-intake'
import { useTheme } from '@/features/shell/data-access/use-theme'

export default function Layout() {
  return (
    // Must wrap every other provider so a share that launches the app is not missed.
    <ShareIntentProvider>
      <AppProviders>
        <AppTabs />
        <ScanFeatureShareIntake />
      </AppProviders>
    </ShareIntentProvider>
  )
}

function AppTabs() {
  const { backgroundColor, isDark, mutedColor, tintColor } = useTheme()

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor },
        tabBarActiveTintColor: tintColor,
        tabBarHideOnKeyboard: true,
        tabBarInactiveTintColor: mutedColor,
        tabBarStyle: {
          backgroundColor,
          borderTopColor: isDark ? '#1F2937' : '#E5E7EB',
        },
      }}
    >
      <Tabs.Screen
        name="(wallet)"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'wallet' : 'wallet-outline'} size={size} />
          ),
          title: 'Wallet',
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'scan' : 'scan-outline'} size={size} />
          ),
          title: 'Scan',
        }}
      />
      <Tabs.Screen
        name="spotted"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'eye' : 'eye-outline'} size={size} />
          ),
          title: 'Spotted',
        }}
      />
      <Tabs.Screen
        name="tools"
        options={{
          // Template developer tools, kept as a route but out of the tab bar.
          href: null,
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'construct' : 'construct-outline'} size={size} />
          ),
          title: 'Tools',
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'settings' : 'settings-outline'} size={size} />
          ),
          title: 'Settings',
        }}
      />
    </Tabs>
  )
}
