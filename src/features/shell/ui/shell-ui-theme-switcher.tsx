import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps } from 'react'
import { View } from 'react-native'

import type { Theme } from '@/features/shell/data-access/use-theme'
import { setTheme, useTheme } from '@/features/shell/data-access/use-theme'
import { useColors } from '@/features/ui/colors'
import { Press } from '@/features/ui/press'
import { Txt } from '@/features/ui/text'

type ThemeIcon = ComponentProps<typeof Ionicons>['name']

const themeIcons: Record<Theme, ThemeIcon> = {
  dark: 'moon-outline',
  light: 'sunny-outline',
  system: 'phone-portrait-outline',
}

export function ShellUiThemeSwitcher() {
  const { activeTheme, themes } = useTheme()
  const colors = useColors()

  return (
    <View style={{ backgroundColor: colors.raised, borderRadius: 18, flexDirection: 'row', gap: 4, padding: 4 }}>
      {themes.map((theme) => {
        const isSelected = activeTheme === theme.name
        return (
          <Press
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected }}
            key={theme.name}
            onPress={() => setTheme(theme.name)}
            style={{
              alignItems: 'center',
              backgroundColor: isSelected ? colors.surface : 'transparent',
              borderRadius: 14,
              flex: 1,
              flexDirection: 'row',
              gap: 6,
              height: 44,
              justifyContent: 'center',
            }}
          >
            <Ionicons color={isSelected ? colors.limeText : colors.muted} name={themeIcons[theme.name]} size={18} />
            <Txt tone={isSelected ? 'ink' : 'muted'} variant="label">
              {theme.label}
            </Txt>
          </Press>
        )
      })}
    </View>
  )
}
