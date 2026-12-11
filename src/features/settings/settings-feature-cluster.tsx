import type { SolanaClusterId } from '@wallet-ui/react-native-kit'
import { useState } from 'react'
import { TextInput, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { AppClusterSwitcher } from '@/features/core/ui/app-cluster-switcher'
import { Button } from '@/features/ui/button'
import { FONT, useColors } from '@/features/ui/colors'
import { Header } from '@/features/ui/header'
import { Screen } from '@/features/ui/screen'
import { Txt } from '@/features/ui/text'

export function SettingsFeatureCluster() {
  const { cluster, clusters, resetClusters, updateClusterUrl } = useAppCluster()
  const colors = useColors()
  const [selectedClusterId, setSelectedClusterId] = useState<SolanaClusterId>(cluster.id)
  const selectedCluster = clusters.find((item) => item.id === selectedClusterId) ?? clusters[0]
  const [draftUrls, setDraftUrls] = useState<Record<string, string>>({})
  const [status, setStatus] = useState<string | null>(null)
  const url = selectedCluster ? (draftUrls[selectedCluster.id] ?? selectedCluster.url) : ''

  return (
    <Screen>
      <Header back subtitle="Choose the network, then set the RPC it talks to." title="RPC endpoints" />
      <AppClusterSwitcher
        onSelectCluster={(clusterId) => {
          setSelectedClusterId(clusterId)
          setStatus(null)
        }}
        selectedClusterId={selectedClusterId}
      />
      {selectedCluster ? (
        <View style={{ gap: 12 }}>
          <Txt tone="muted" variant="label">{`${selectedCluster.label} RPC URL`}</Txt>
          <TextInput
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            onChangeText={(value) => setDraftUrls((current) => ({ ...current, [selectedCluster.id]: value }))}
            placeholder="https://"
            placeholderTextColor={colors.faint}
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.line,
              borderRadius: 16,
              borderWidth: 1,
              color: colors.ink,
              fontFamily: FONT.medium,
              fontSize: 14,
              height: 52,
              paddingHorizontal: 16,
            }}
            value={url}
          />
          <Txt tone="faint" variant="caption">
            Leave it empty to keep the network listed but switched off.
          </Txt>
          {status ? (
            <Txt tone="muted" variant="small">
              {status}
            </Txt>
          ) : null}
          <Button
            label="Save URL"
            onPress={() => {
              try {
                updateClusterUrl(selectedCluster.id, url)
                setDraftUrls((current) => {
                  const next = { ...current }
                  delete next[selectedCluster.id]
                  return next
                })
                setStatus(`${selectedCluster.label} URL saved.`)
              } catch (error) {
                setStatus(error instanceof Error ? error.message : 'Could not save that URL.')
              }
            }}
          />
          <Button
            label="Reset to defaults"
            onPress={() => {
              resetClusters()
              setDraftUrls({})
              setStatus('Networks reset to their defaults.')
            }}
            variant="ghost"
          />
        </View>
      ) : null}
    </Screen>
  )
}
