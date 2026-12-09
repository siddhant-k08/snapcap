import Ionicons from '@expo/vector-icons/Ionicons'
import type { SolanaClusterId } from '@wallet-ui/react-native-kit'
import { View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { useColors } from '@/features/ui/colors'
import { Press } from '@/features/ui/press'
import { Txt } from '@/features/ui/text'

export function AppClusterSwitcher({
  onSelectCluster,
  selectedClusterId,
}: {
  onSelectCluster?: (clusterId: SolanaClusterId) => void
  selectedClusterId?: SolanaClusterId
}) {
  const { cluster: activeCluster, clusters, setCluster } = useAppCluster()
  const colors = useColors()
  const selectedId = selectedClusterId ?? activeCluster.id

  return (
    <View style={{ gap: 10 }}>
      {clusters.map((cluster) => {
        const isActive = activeCluster.id === cluster.id
        const isSelected = selectedId === cluster.id

        return (
          <Press
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected }}
            key={cluster.id}
            onPress={() => {
              onSelectCluster?.(cluster.id)
              if (cluster.isEnabled) setCluster(cluster.id)
            }}
            style={{
              alignItems: 'center',
              backgroundColor: isSelected ? colors.limeWash : colors.surface,
              borderColor: isSelected ? colors.lime : colors.line,
              borderRadius: 18,
              borderWidth: 1,
              flexDirection: 'row',
              gap: 12,
              opacity: cluster.isEnabled ? 1 : 0.55,
              padding: 14,
            }}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="label">{cluster.label}</Txt>
              <Txt numberOfLines={1} tone="muted" variant="caption">
                {cluster.url || 'No RPC URL set. Add one to use it.'}
              </Txt>
            </View>
            {isActive ? (
              <Ionicons color={colors.limeText} name="checkmark-circle" size={22} />
            ) : (
              <View style={{ borderColor: colors.faint, borderRadius: 11, borderWidth: 1.5, height: 22, width: 22 }} />
            )}
          </Press>
        )
      })}
    </View>
  )
}
