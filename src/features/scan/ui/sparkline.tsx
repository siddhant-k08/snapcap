import { useState } from 'react'
import { View } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'

import { sparklinePath } from '@/features/market/asset'
import { useColors } from '@/features/ui/colors'

const CHART_HEIGHT = 64

/** Seven days of closes as a line, green when it ended higher than it started. */
export function Sparkline({ closes }: { closes: number[] }) {
  const colors = useColors()
  const [width, setWidth] = useState(0)
  const color = closes[closes.length - 1] >= closes[0] ? colors.gain : colors.loss
  const path = width > 0 ? sparklinePath(closes, width - 8, CHART_HEIGHT - 12) : ''
  // The path ends at the last close; mirror its maths to place the end dot.
  const min = Math.min(...closes)
  const max = Math.max(...closes)
  const last = closes[closes.length - 1]
  const endY = 6 + (CHART_HEIGHT - 12) * (1 - (max === min ? 0.5 : (last - min) / (max - min)))

  return (
    <View onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)} style={{ height: CHART_HEIGHT }}>
      {width > 0 ? (
        <Svg height={CHART_HEIGHT} width={width}>
          <Path
            d={path}
            fill="none"
            stroke={color}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2.5}
            transform="translate(4 6)"
          />
          <Circle cx={width - 4} cy={endY} fill={color} r={4} />
        </Svg>
      ) : null}
    </View>
  )
}
