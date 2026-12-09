import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useColors } from '@/features/ui/colors'

/** A bottom sheet: scrim, rounded surface, grabber and scrolling content. Tapping outside, or Back, closes it. */
export function Sheet({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const colors = useColors()
  const { bottom } = useSafeAreaInsets()

  return (
    <Modal animationType="slide" onRequestClose={onClose} statusBarTranslucent transparent visible>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <Pressable
          accessibilityLabel="Close"
          onPress={onClose}
          style={{ backgroundColor: 'rgba(0,0,0,0.55)', flex: 1 }}
        />
        <View
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.line,
            borderTopLeftRadius: 32,
            borderTopRightRadius: 32,
            borderWidth: 1,
            maxHeight: '88%',
          }}
        >
          <View style={{ alignItems: 'center', paddingTop: 10 }}>
            <View style={{ backgroundColor: colors.faint, borderRadius: 2, height: 4, opacity: 0.6, width: 40 }} />
          </View>
          <ScrollView
            contentContainerStyle={{ gap: 14, padding: 22, paddingBottom: bottom + 28 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}
