import { useIsFocused } from 'expo-router'
import { Button } from 'heroui-native/button'
import { useCallback, useRef, useState } from 'react'
import { Linking, StyleSheet, Text, View } from 'react-native'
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
import { LABEL_WIDTH, ScanUiLabel, type Selection } from '@/features/scan/ui/scan-ui-label'
import { ScanUiSheet } from '@/features/scan/ui/scan-ui-sheet'

const OCR_OPTIONS = { frameSkipThreshold: 5, language: 'latin' as const }
const UPDATE_MS = 200

type OcrLine = { frame: Parameters<typeof toBox>[0]; text: string }
const withBox = ({ frame, text }: OcrLine): TextLine => ({ box: toBox(frame), text })

export function ScanFeatureCamera() {
  const { hasPermission, requestPermission } = useCameraPermission()
  const device = useCameraDevice('back')
  const isFocused = useIsFocused()
  const { scanText } = useTextRecognition(OCR_OPTIONS)
  const photoOutput = usePhotoOutput({ qualityPrioritization: 'speed' })

  const view = useRef<Size>({ height: 0, width: 0 })
  const updatedAt = useRef(0)
  const [labels, setLabels] = useState<Label[]>([])
  const [selection, setSelection] = useState<Selection>()
  const [snapped, setSnapped] = useState<Query>()
  const [status, setStatus] = useState<string>()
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
      setStatus('Could not recognize the photo. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  if (!hasPermission) {
    return (
      <View className="flex-1 justify-center gap-6 bg-white px-6 dark:bg-black">
        <Text className="text-center text-lg text-neutral-700 dark:text-neutral-300">
          Snapcap needs your camera to find markets around you.
        </Text>
        <Button
          onPress={() =>
            void requestPermission().then((granted) => {
              if (!granted) void Linking.openSettings()
            })
          }
        >
          Allow camera
        </Button>
      </View>
    )
  }

  if (!device) {
    return <Text className="p-6 text-center text-neutral-500">No camera found on this device.</Text>
  }

  return (
    <View
      className="flex-1 bg-black"
      onLayout={({ nativeEvent }) => {
        view.current = nativeEvent.layout
      }}
    >
      <Camera
        device={device}
        isActive={isFocused}
        outputs={[frameOutput, photoOutput]}
        style={StyleSheet.absoluteFill}
      />
      {labels.map((label) => (
        <ScanUiLabel key={label.key} onPress={setSelection} query={label.query} x={label.x} y={label.y} />
      ))}
      <View className="absolute bottom-0 left-0 right-0 items-center gap-3 p-4">
        {snapped ? (
          <View className="h-20" style={{ width: LABEL_WIDTH }}>
            <ScanUiLabel onPress={setSelection} query={snapped} x={LABEL_WIDTH / 2} y={0} />
          </View>
        ) : null}
        {status ? (
          <Text className="rounded-xl px-3 py-2 text-center text-white" style={{ backgroundColor: 'rgba(0,0,0,0.8)' }}>
            {status}
          </Text>
        ) : null}
        <Button isDisabled={busy} onPress={() => void snap()} size="lg">
          {busy ? 'Recognizing…' : 'Snap'}
        </Button>
        <Text
          accessibilityRole="link"
          className="rounded-full px-3 py-1 text-xs text-white underline"
          style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
          onPress={() => void Linking.openURL('https://www.coingecko.com')}
        >
          Data provided by CoinGecko
        </Text>
      </View>
      {selection ? <ScanUiSheet onClose={() => setSelection(undefined)} selection={selection} /> : null}
    </View>
  )
}
