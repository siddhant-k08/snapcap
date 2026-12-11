import Svg, { Circle, Path } from 'react-native-svg'

import { type Colors, useColors } from '@/features/ui/colors'

/** Snapcap's mark: two viewfinder corners catching a rising price line. */
export function Mark({ size = 32, tone }: { size?: number; tone?: Colors }) {
  const theme = useColors()
  const colors = tone ?? theme
  return (
    <Svg height={size} viewBox="0 0 100 100" width={size}>
      <Path
        d="M16 38V28Q16 16 28 16H38M84 62V72Q84 84 72 84H62M28 66L43 50L55 60L74 36"
        fill="none"
        stroke={colors.ink}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={10}
      />
      <Circle cx={74} cy={36} fill={colors.ink} r={8.5} />
    </Svg>
  )
}
