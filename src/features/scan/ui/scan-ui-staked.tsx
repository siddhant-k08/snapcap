import Ionicons from '@expo/vector-icons/Ionicons'
import { Linking, View } from 'react-native'

import { friendlyMessage } from '@/features/core/errors'
import type { useUnstake } from '@/features/market/data-access/use-stake'
import { formatTokenAmount } from '@/features/market/estimate'
import { earnedLabel, type Position } from '@/features/market/stake'
import { Button } from '@/features/ui/button'
import { useColors } from '@/features/ui/colors'
import { Txt } from '@/features/ui/text'

export const explorerTx = (signature: string) => `https://explorer.solana.com/tx/${signature}?cluster=devnet`

/** One stake: what is in it, what it has earned, and the way out. */
export function StakedPosition({ position, unstake }: { position: Position; unstake: ReturnType<typeof useUnstake> }) {
  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10 }}>
      <View style={{ flex: 1 }}>
        <Txt numberOfLines={1} variant="small">
          {`${formatTokenAmount(Number(position.amount) / 1e9)} ${position.symbol} staked`}
        </Txt>
        <Txt
          numberOfLines={1}
          style={{ fontSize: 12 }}
          tone={position.earnedLamports === '0' ? 'muted' : 'gain'}
          variant="mono"
        >
          {earnedLabel(position)}
        </Txt>
      </View>
      <Button
        busy={unstake.isPending && unstake.variables?.id === position.id}
        compact
        disabled={unstake.isPending}
        label="Unstake"
        onPress={() => unstake.mutate(position)}
        variant="secondary"
      />
    </View>
  )
}

/** The receipt or the refusal for the last unstake. */
export function UnstakeResult({ unstake }: { unstake: ReturnType<typeof useUnstake> }) {
  const colors = useColors()
  const done = unstake.data
  if (done) {
    const reward = done.rewardTokens
      ? ` plus ${formatTokenAmount(Number(done.rewardTokens) / 1e9)} earned`
      : done.rewardLamports
        ? ` plus ${formatTokenAmount(Number(done.rewardLamports) / 1e9)} SOL earned`
        : ''
    return (
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
        <Ionicons color={colors.gain} name="checkmark-circle" size={20} />
        <Txt style={{ flex: 1 }} variant="small">
          {`Back in your wallet: ${formatTokenAmount(Number(done.amount) / 1e9)} ${done.symbol}${reward}. `}
          <Txt
            accessibilityRole="link"
            onPress={() => void Linking.openURL(explorerTx(done.signature))}
            tone="link"
            variant="small"
          >
            View on Solana Explorer
          </Txt>
        </Txt>
      </View>
    )
  }
  if (!unstake.error) return null
  const cancelled = /cancel/i.test(unstake.error.message)
  return (
    <Txt tone={cancelled ? 'muted' : 'loss'} variant="small">
      {cancelled ? 'Unstake cancelled.' : friendlyMessage(unstake.error, unstake.error.message)}
    </Txt>
  )
}
