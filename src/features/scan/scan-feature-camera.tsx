import { useIsFocused, useNavigation } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useFrameOutput,
  usePhotoOutput,
} from 'react-native-vision-camera'
import { useTextRecognition } from 'react-native-vision-camera-ocr-plus'
import { scheduleOnRN } from 'react-native-worklets'

import type { Query } from '@/features/market/resolve'
import { recognize } from '@/features/scan/data-access/recognize'
import { detect, type Label, type Size, type TextLine, toBox, track } from '@/features/scan/labels'
import { addToTray, type TrayItem } from '@/features/scan/tray'
import { LABEL_HEIGHT, ScanUiLabel, type Selection, tokenKey } from '@/features/scan/ui/scan-ui-label'
import { ScanUiResolver, ScanUiTray } from '@/features/scan/ui/scan-ui-tray'
import { ScanUiSheet } from '@/features/scan/ui/scan-ui-sheet'
import { ScanUiViewfinder } from '@/features/scan/ui/scan-ui-viewfinder'
import { DOCK_HEIGHT } from '@/features/ui/screen'
import { Button } from '@/features/ui/button'
import { useColors } from '@/features/ui/colors'
import { Mark } from '@/features/ui/mark'
import { Txt } from '@/features/ui/text'
import { friendlyMessage } from '@/features/core/errors'

const OCR_OPTIONS = { frameSkipThreshold: 5, language: 'latin' as const }
const UPDATE_MS = 200

type OcrLine = { frame: Parameters<typeof toBox>[0]; text: string }
const withBox = ({ frame, text }: OcrLine): TextLine => ({ box: toBox(frame), text })

export function ScanFeatureCamera() {
  const { hasPermission, requestPermission } = useCameraPermission()
  const device = useCameraDevice('back')
  const isFocused = useIsFocused()
  const colors = useColors()
  const { top } = useSafeAreaInsets()
  const { scanText } = useTextRecognition(OCR_OPTIONS)
  const photoOutput = usePhotoOutput({ qualityPrioritization: 'speed' })

  const view = useRef<Size>({ height: 0, width: 0 })
  const updatedAt = useRef(0)
  const [labels, setLabels] = useState<Label[]>([])
  const [selection, setSelection] = useState<Selection>()
  const [snapped, setSnapped] = useState<Query>()
  const [status, setStatus] = useState<string>()
  const [tray, setTray] = useState<TrayItem[]>([])
  const [viewHeight, setViewHeight] = useState(0)
  const catchFind = useCallback(
    ({ best, query }: Selection) => setTray((current) => addToTray(current, { query, token: tokenKey(best) })),
    [],
  )
  const [busy, setBusy] = useState(false)

  const onText = useCallback((lines: OcrLine[], image: Size) => {
    const now = Date.now()
    if (now - updatedAt.current < UPDATE_MS) return
    updatedAt.current = now
    setLabels((current) => track(current, detect(lines.map(withBox), image, view.current), now))
  }, [])

  const frameOutput = useFrameOutput({
    onFrame: (frame) => {
      'worklet'
      const result = scanText(frame)
      // Text boxes are relative to the upright image.
      const sideways = frame.orientation === 'left' || frame.orientation === 'right'
      const image = {
        height: sideways ? frame.width : frame.height,
        width: sideways ? frame.height : frame.width,
      }
      frame.dispose()
      const lines = (result.blocks ?? []).flatMap((block) =>
        block.lines.map((line) => ({ frame: line.lineFrame, text: line.lineText })),
      )
      scheduleOnRN(onText, lines, image)
    },
    pixelFormat: 'rgb',
  })

  const navigation = useNavigation()
  const snapRef = useRef<() => void>(undefined)
  // The dock's centre key is the shutter while this tab is open.
  useEffect(
    () =>
      navigation.addListener('tabPress' as never, (event: { preventDefault: () => void }) => {
        // Pressing the key from another tab only opens the scanner.
        if (!navigation.isFocused()) return
        event.preventDefault()
        snapRef.current?.()
      }),
    [navigation],
  )

  async function snap() {
    setBusy(true)
    setStatus(undefined)
    setSnapped(undefined)
    try {
      const { filePath } = await photoOutput.capturePhotoToFile({}, {})
      const query = await recognize(`file://${filePath}`)
      if (query) setSnapped(query)
      else setStatus('Nothing with a market found. Try getting closer.')
    } catch (error) {
      console.warn(error)
      setStatus(friendlyMessage(error, 'Could not recognize the photo. Try again.'))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    snapRef.current = busy || !hasPermission ? undefined : () => void snap()
  })

  if (!hasPermission) {
    return (
      <View
        style={{
          alignItems: 'center',
          backgroundColor: colors.bg,
          flex: 1,
          gap: 20,
          justifyContent: 'center',
          paddingHorizontal: 32,
        }}
      >
        <Mark size={56} />
        <Txt style={{ textAlign: 'center' }} variant="title">
          Let Snapcap see
        </Txt>
        <Txt style={{ textAlign: 'center' }} tone="muted">
          Your camera reads tickers, names and addresses, and recognizes everyday things. Nothing is stored on your
          phone.
        </Txt>
        <Button
          label="Allow camera"
          onPress={() =>
            void requestPermission().then((granted) => {
              if (!granted) void Linking.openSettings()
            })
          }
          size="lg"
        />
      </View>
    )
  }

  if (!device) {
    return (
      <View
        style={{ alignItems: 'center', backgroundColor: colors.bg, flex: 1, justifyContent: 'center', padding: 32 }}
      >
        <Txt style={{ textAlign: 'center' }} tone="muted">
          No camera found on this device.
        </Txt>
      </View>
    )
  }

  // Chips over the camera follow the theme; the picture behind them does not.
  const glass = { backgroundColor: colors.surface, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 }

  return (
    <View
      onLayout={({ nativeEvent }) => {
        view.current = nativeEvent.layout
        setViewHeight(nativeEvent.layout.height)
      }}
      style={{ backgroundColor: '#000', flex: 1 }}
    >
      <Camera
        device={device}
        isActive={isFocused}
        outputs={[frameOutput, photoOutput]}
        style={StyleSheet.absoluteFill}
      />
      <ScanUiViewfinder />
      {labels.map((label) => (
        <ScanUiLabel
          key={label.key}
          // Clear of the dock, the hint and the list of finds (three rows at most).
          maxTop={viewHeight - DOCK_HEIGHT - LABEL_HEIGHT - (tray.length ? 160 : 60)}
          onPress={setSelection}
          onResolved={catchFind}
          query={label.query}
          x={label.x}
          y={label.y}
        />
      ))}

      <View
        pointerEvents="box-none"
        style={{
          alignItems: 'center',
          flexDirection: 'row',
          justifyContent: 'space-between',
          left: 16,
          position: 'absolute',
          right: 16,
          top: top + 10,
        }}
      >
        <View style={[glass, { alignItems: 'center', flexDirection: 'row', gap: 8 }]}>
          <Mark size={18} />
          <Txt variant="label">{tray.length ? `Live, ${tray.length} found` : 'Snapcap'}</Txt>
        </View>
        <Txt
          accessibilityRole="link"
          onPress={() => void Linking.openURL('https://www.coingecko.com')}
          style={[glass, { overflow: 'hidden' }]}
          tone="muted"
          variant="caption"
        >
          Data by CoinGecko
        </Txt>
      </View>

      <View
        pointerEvents="box-none"
        style={{ alignItems: 'center', bottom: DOCK_HEIGHT + 14, gap: 14, left: 0, position: 'absolute', right: 0 }}
      >
        {snapped ? (
          // A snap is a deliberate ask, so its answer opens straight away and joins the tray.
          <ScanUiResolver
            onMissing={() => {
              setStatus(`No market found for ${snapped.query}.`)
              setSnapped(undefined)
            }}
            onResolved={(found) => {
              catchFind(found)
              setSelection(found)
              setSnapped(undefined)
            }}
            query={snapped}
          />
        ) : null}
        {busy || snapped ? (
          <View style={[glass, { alignItems: 'center', flexDirection: 'row', gap: 8 }]}>
            <ActivityIndicator color={colors.ink} size="small" />
            <Txt variant="small">Finding its market…</Txt>
          </View>
        ) : status ? (
          <Txt style={[glass, { maxWidth: 320, overflow: 'hidden', textAlign: 'center' }]} variant="small">
            {status}
          </Txt>
        ) : labels.length === 0 && !snapped && tray.length === 0 ? (
          <Txt
            style={[glass, { marginHorizontal: 24, overflow: 'hidden', textAlign: 'center' }]}
            tone="muted"
            variant="small"
          >
            Point at a ticker, name or address. Tap the shutter for anything else.
          </Txt>
        ) : null}
        <ScanUiTray items={tray} onPress={setSelection} />
      </View>

      {selection ? <ScanUiSheet onClose={() => setSelection(undefined)} selection={selection} /> : null}
    </View>
  )
}
