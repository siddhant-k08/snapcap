import { View } from 'react-native'
import Svg, { Path } from 'react-native-svg'

import { sparklinePath } from '@/features/market/asset'
import { useColors } from '@/features/ui/colors'

/** A week of closes as a single line: green if it ended higher, red if lower. */
export function MiniChart({ closes, height = 24, width = 56 }: { closes: number[]; height?: number; width?: number }) {
  const colors = useColors()
  if (closes.length < 2) return <View style={{ height, width }} />
  const color = closes[closes.length - 1] >= closes[0] ? colors.gain : colors.loss
  return (
    <Svg accessibilityElementsHidden height={height} width={width}>
      <Path
        d={sparklinePath(closes, width - 2, height - 4)}
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.6}
        transform="translate(1 2)"
      />
    </Svg>
  )
}
