import { useMutation } from '@tanstack/react-query'
import { useShareIntentContext } from 'expo-share-intent'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Modal, View } from 'react-native'

import { cgGet } from '@/features/market/data-access/cg-get'
import { resolve } from '@/features/market/resolve'
import { recognize } from '@/features/scan/data-access/recognize'
import type { Selection } from '@/features/scan/ui/scan-ui-label'
import { ScanUiSheet } from '@/features/scan/ui/scan-ui-sheet'
import { Button } from '@/features/ui/button'
import { useColors } from '@/features/ui/colors'
import { Txt } from '@/features/ui/text'
import { FriendlyError, friendlyMessage } from '@/features/core/errors'

async function selectionFromImage(uri: string): Promise<Selection> {
  const query = await recognize(uri)
  if (!query) throw new FriendlyError('Nothing with a market found in this image.')
  const [best] = await resolve(query, cgGet)
  if (!best) throw new FriendlyError(`No market found for ${query.query}.`)
  return { best, query }
}

/** Opens the asset sheet for an image shared into Snapcap from another app, such as a screenshot from X. */
export function ScanFeatureShareIntake() {
  const { hasShareIntent, resetShareIntent, shareIntent } = useShareIntentContext()
  const [selection, setSelection] = useState<Selection>()
  const intake = useMutation({ mutationFn: selectionFromImage, onSuccess: setSelection })
  const { mutate, reset } = intake
  const colors = useColors()

  useEffect(() => {
    if (!hasShareIntent) return
    const image = shareIntent.files?.find((file) => file.mimeType.startsWith('image/'))
    resetShareIntent()
    if (image) mutate(image.path)
  }, [hasShareIntent, mutate, resetShareIntent, shareIntent.files])

  if (selection) return <ScanUiSheet onClose={() => setSelection(undefined)} selection={selection} />
  if (intake.isIdle || intake.isSuccess) return null

  return (
    <Modal animationType="fade" onRequestClose={reset} statusBarTranslucent transparent visible>
      <View
        style={{
          alignItems: 'center',
          backgroundColor: 'rgba(0,0,0,0.6)',
          flex: 1,
          justifyContent: 'center',
          paddingHorizontal: 28,
        }}
      >
        <View
          style={{
            alignItems: 'center',
            backgroundColor: colors.surface,
            borderColor: colors.line,
            borderRadius: 28,
            borderWidth: 1,
            gap: 16,
            padding: 24,
            width: '100%',
          }}
        >
          {intake.isPending ? (
            <>
              <ActivityIndicator color={colors.accent} />
              <Txt style={{ textAlign: 'center' }}>Looking for markets in your screenshot…</Txt>
            </>
          ) : (
            <>
              <Txt style={{ textAlign: 'center' }}>
                {friendlyMessage(intake.error, 'Could not read the shared image.')}
              </Txt>
              <Button label="Close" onPress={reset} variant="secondary" />
            </>
          )}
        </View>
      </View>
    </Modal>
  )
}
