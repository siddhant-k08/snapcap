import Svg, { Circle, Ellipse, Path } from 'react-native-svg'

import { type Colors, useColors } from '@/features/ui/colors'

/** Snapcap's mark: viewfinder corners around a gecko's eye, slit pupil and all. */
export function Mark({ size = 32, tone }: { size?: number; tone?: Colors }) {
  const theme = useColors()
  const colors = tone ?? theme
  return (
    <Svg height={size} viewBox="0 0 32 32" width={size}>
      <Path
        d="M3 10V6a3 3 0 0 1 3-3h4M22 3h4a3 3 0 0 1 3 3v4M29 22v4a3 3 0 0 1-3 3h-4M10 29H6a3 3 0 0 1-3-3v-4"
        fill="none"
        stroke={colors.ink}
        strokeLinecap="round"
        strokeWidth={3}
      />
      <Circle cx={16} cy={16} fill={colors.ink} r={6.5} />
      <Ellipse cx={16} cy={16} fill={colors.bg} rx={1.5} ry={4.4} />
    </Svg>
  )
}
