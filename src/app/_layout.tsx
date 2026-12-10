import '../global.css'

import {
  BricolageGrotesque_500Medium,
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_800ExtraBold,
} from '@expo-google-fonts/bricolage-grotesque'
import { GeistMono_500Medium, GeistMono_600SemiBold } from '@expo-google-fonts/geist-mono'
import { useFonts } from 'expo-font'
import { Tabs } from 'expo-router/js-tabs'
import { ShareIntentProvider } from 'expo-share-intent'
import * as SplashScreen from 'expo-splash-screen'
import { useEffect } from 'react'

import { AppProviders } from '@/features/core/data-access/app-providers'
import { ScanFeatureShareIntake } from '@/features/scan/scan-feature-share-intake'
import { SessionKeeper } from '@/features/session/session-keeper'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiDock } from '@/features/shell/ui/shell-ui-dock'

void SplashScreen.preventAutoHideAsync()

export default function Layout() {
  const [loaded, failed] = useFonts({
    BricolageGrotesque_500Medium,
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_800ExtraBold,
    GeistMono_500Medium,
    GeistMono_600SemiBold,
  })
  const ready = loaded || failed

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync()
  }, [ready])

  // A missing font must never block the app, so a failed load falls through to system type.
  if (!ready) return null

  return (
    // Must wrap every other provider so a share that launches the app is not missed.
    <ShareIntentProvider>
      <AppProviders>
        <AppTabs />
        <ScanFeatureShareIntake />
        <SessionKeeper />
      </AppProviders>
    </ShareIntentProvider>
  )
}

function AppTabs() {
  const { backgroundColor } = useTheme()

  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor }, tabBarHideOnKeyboard: true }}
      tabBar={(props) => <ShellUiDock {...props} />}
    >
      <Tabs.Screen name="(wallet)" options={{ title: 'Wallet' }} />
      <Tabs.Screen name="search" options={{ title: 'Search' }} />
      <Tabs.Screen name="scan" options={{ title: 'Scan' }} />
      <Tabs.Screen name="spotted" options={{ title: 'Spotted' }} />
      {/* Template developer tools, kept as a route but out of the dock. */}
      <Tabs.Screen name="tools" options={{ href: null, title: 'Tools' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
      {/* Landing for the verified App Link; redirects home. */}
      <Tabs.Screen name="snapcap" options={{ href: null }} />
    </Tabs>
  )
}
