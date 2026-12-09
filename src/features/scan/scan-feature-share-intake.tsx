import { useMutation } from '@tanstack/react-query'
import { useShareIntentContext } from 'expo-share-intent'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Modal, Pressable, Text, View } from 'react-native'

import { cgGet } from '@/features/market/data-access/cg-get'
import { resolve } from '@/features/market/resolve'
import { recognize } from '@/features/scan/data-access/recognize'
import type { Selection } from '@/features/scan/ui/scan-ui-label'
import { ScanUiSheet } from '@/features/scan/ui/scan-ui-sheet'

async function selectionFromImage(uri: string): Promise<Selection> {
  const query = await recognize(uri)
  if (!query) throw new Error('Nothing with a market found in this image.')
  const [best] = await resolve(query, cgGet)
  if (!best) throw new Error(`No market found for ${query.query}.`)
  return { best, query }
}

/** Opens the asset sheet for an image shared into Snapcap from another app, such as a screenshot from X. */
export function ScanFeatureShareIntake() {
  const { hasShareIntent, resetShareIntent, shareIntent } = useShareIntentContext()
  const [selection, setSelection] = useState<Selection>()
  const intake = useMutation({ mutationFn: selectionFromImage, onSuccess: setSelection })
  const { mutate, reset } = intake

  useEffect(() => {
    if (!hasShareIntent) return
    const image = shareIntent.files?.find((file) => file.mimeType.startsWith('image/'))
    resetShareIntent()
    if (image) mutate(image.path)
  }, [hasShareIntent, mutate, resetShareIntent, shareIntent.files])

  if (selection) return <ScanUiSheet onClose={() => setSelection(undefined)} selection={selection} />
  if (intake.isIdle || intake.isSuccess) return null

  return (
    <Modal animationType="fade" onRequestClose={reset} transparent visible>
      <View className="flex-1 items-center justify-center px-8" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
        <View className="w-full items-center gap-4 rounded-3xl bg-white p-6 dark:bg-neutral-900">
          {intake.isPending ? (
            <>
              <ActivityIndicator />
              <Text className="text-center text-base text-neutral-900 dark:text-white">
                Looking for markets in your screenshot…
              </Text>
            </>
          ) : (
            <>
              <Text className="text-center text-base text-neutral-900 dark:text-white">
                {intake.error?.message ?? 'Could not read the shared image.'}
              </Text>
              <Pressable accessibilityRole="button" className="px-4 py-2 active:opacity-60" onPress={reset}>
                <Text className="text-base font-bold" style={{ color: '#16a34a' }}>
                  Close
                </Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    </Modal>
  )
}
