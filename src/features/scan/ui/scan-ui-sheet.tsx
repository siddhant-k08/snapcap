import { Linking, Modal, Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useMarket } from '@/features/market/data-access/use-market'
import { formatChange, formatUsd } from '@/features/scan/ui/format'
import type { Selection } from '@/features/scan/ui/scan-ui-label'

export function ScanUiSheet({ onClose, selection }: { onClose: () => void; selection: Selection }) {
  const { price } = useMarket(selection.query)
  const { bottom } = useSafeAreaInsets()
  const { best } = selection
  const change = formatChange(price?.change24h)

  return (
    <Modal animationType="slide" onRequestClose={onClose} transparent visible>
      <Pressable accessibilityLabel="Close" className="flex-1" onPress={onClose} />
      <View
        className="gap-2 rounded-t-3xl bg-white px-6 pt-6 dark:bg-neutral-900"
        style={{ paddingBottom: bottom + 24 }}
      >
        <Text className="text-2xl font-bold text-neutral-900 dark:text-white">{best.name}</Text>
        <Text className="text-base text-neutral-500">
          {best.symbol}
          {best.issuer ? ` by ${best.issuer}` : ''}
        </Text>
        <Text className="text-3xl font-bold text-neutral-900 dark:text-white">
          {formatUsd(price?.usd)} {change ? <Text className="text-lg">{change}</Text> : null}
        </Text>
        {best.solanaMint ? (
          <Text className="text-sm text-neutral-500" selectable>
            {best.solanaMint}
          </Text>
        ) : null}
        <Text
          accessibilityRole="link"
          className="pt-2 text-sm text-neutral-500 underline"
          onPress={() => void Linking.openURL('https://www.coingecko.com')}
        >
          Data provided by CoinGecko
        </Text>
      </View>
    </Modal>
  )
}
