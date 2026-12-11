import { View } from 'react-native'
import Svg, { Path } from 'react-native-svg'

const SIZE = 250

/** Four corner brackets: a quiet hint of where to point, never in the way of the labels. */
export function ScanUiViewfinder() {
  return (
    <View
      pointerEvents="none"
      style={{
        alignItems: 'center',
        bottom: 0,
        justifyContent: 'center',
        left: 0,
        position: 'absolute',
        right: 0,
        top: 0,
      }}
    >
      <Svg height={SIZE} opacity={0.7} viewBox="0 0 100 100" width={SIZE}>
        <Path
          d="M4 24V12a8 8 0 0 1 8-8h12M76 4h12a8 8 0 0 1 8 8v12M96 76v12a8 8 0 0 1-8 8H76M24 96H12a8 8 0 0 1-8-8V76"
          fill="none"
          stroke="#EEF0F3"
          strokeLinecap="round"
          strokeWidth={2.4}
        />
      </Svg>
    </View>
  )
}
