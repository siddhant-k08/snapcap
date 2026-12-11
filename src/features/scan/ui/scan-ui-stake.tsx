import Ionicons from '@expo/vector-icons/Ionicons'
import { useState } from 'react'
import { Linking, View } from 'react-native'

import { friendlyMessage } from '@/features/core/errors'
import { useSolPrice } from '@/features/market/data-access/use-sol-price'
import { useStake, useUnstake } from '@/features/market/data-access/use-stake'
import { estimateSale, formatTokenAmount } from '@/features/market/estimate'
import type { Candidate } from '@/features/market/resolve'
import { type Position, stakeError } from '@/features/market/stake'
import { formatUsd } from '@/features/scan/ui/format'
import { type Share, ShareAmountPicker, shareUnits } from '@/features/scan/ui/scan-ui-amount'
import { explorerTx, StakedPosition, UnstakeResult } from '@/features/scan/ui/scan-ui-staked'
import { Button } from '@/features/ui/button'
import { useColors } from '@/features/ui/colors'
import { Txt } from '@/features/ui/text'

export function StakePanel({
  asset,
  assetUsd,
  held,
  nextRewardHours,
  onFocusAmount,
  positions,
}: {
  asset: Candidate
  assetUsd: number
  /** What is in the wallet and so can be staked, in base units. */
  held: bigint
  nextRewardHours: number | undefined
  onFocusAmount: () => void
  positions: Position[]
}) {
  const colors = useColors()
  const stake = useStake(asset)
  const unstake = useUnstake()
  const solUsd = useSolPrice().data?.usd
  const [choice, setChoice] = useState<Share>(25)
  const [text, setText] = useState('')
  const { error, units } = shareUnits(choice, text, held, 'stake')
  const preview = units === undefined ? undefined : estimateSale({ assetUsd, solUsd, units })
  // Checked here so the wallet is never opened for a stake the backend would refuse.
  const limit = stakeError(preview?.sol)
  const amount = (value: bigint) => formatTokenAmount(Number(value) / 1e9)

  return (
    <View
      style={{
        backgroundColor: colors.limeWash,
        borderColor: colors.line,
        borderRadius: 22,
        borderWidth: 1,
        gap: 12,
        padding: 16,
      }}
    >
      {held > 0n ? (
        <>
          <Txt tone="muted" variant="small">
            {`You can stake ${amount(held)} ${asset.symbol}`}
          </Txt>
          <ShareAmountPicker
            action="Stake"
            busy={stake.isPending}
            choice={choice}
            error={error}
            held={held}
            onChoice={(next) => {
              setChoice(next)
              stake.reset()
            }}
            onFocusAmount={onFocusAmount}
            onText={(next) => {
              setText(next)
              stake.reset()
            }}
            symbol={asset.symbol}
            text={text}
          />
          {preview ? (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt tone="muted" variant="small">
                Worth
              </Txt>
              <Txt tone="muted" variant="mono">
                {formatUsd(preview.usd)}
              </Txt>
            </View>
          ) : null}
          {limit ? (
            <Txt tone="loss" variant="caption">
              {limit}
            </Txt>
          ) : null}
          <Button
            busy={stake.isPending}
            disabled={units === undefined || !!limit}
            label={
              stake.isPending
                ? 'Waiting for your wallet…'
                : units === undefined
                  ? 'Enter an amount'
                  : `Stake ${amount(units)} ${asset.symbol}`
            }
            onPress={() => {
              unstake.reset()
              if (units !== undefined) stake.mutate(units)
            }}
            size="lg"
          />
        </>
      ) : null}
      {stake.data && !unstake.data ? (
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
          <Ionicons color={colors.mint} name="checkmark-circle" size={20} />
          <Txt style={{ flex: 1 }} variant="small">
            {`Staked ${amount(stake.data.units)} ${asset.symbol}. `}
            <Txt
              accessibilityRole="link"
              onPress={() => void Linking.openURL(explorerTx(stake.data.signature))}
              tone="lime"
              variant="small"
            >
              View on Solana Explorer
            </Txt>
          </Txt>
        </View>
      ) : stake.error ? (
        <Txt tone={/cancel/i.test(stake.error.message) ? 'muted' : 'loss'} variant="small">
          {/cancel/i.test(stake.error.message) ? 'Stake cancelled.' : friendlyMessage(stake.error, stake.error.message)}
        </Txt>
      ) : null}
      {positions.map((position) => (
        <StakedPosition key={position.id} position={position} unstake={unstake} />
      ))}
      <UnstakeResult unstake={unstake} />
      <Txt tone="muted" variant="caption">
        {`Earns devnet SOL staking rewards, paid in ${asset.symbol} when you unstake.`}
        {nextRewardHours ? ` Next reward in about ${nextRewardHours} h.` : ''}
      </Txt>
    </View>
  )
}
