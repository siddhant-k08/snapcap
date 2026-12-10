import Ionicons from '@expo/vector-icons/Ionicons'
import { useState } from 'react'
import { Linking, TextInput, View } from 'react-native'

import { friendlyMessage } from '@/features/core/errors'
import { useBuy, useSell } from '@/features/market/data-access/use-buy'
import { useHoldings } from '@/features/market/data-access/use-holdings'
import { useJupiterQuote } from '@/features/market/data-access/use-jupiter'
import { useSolPrice } from '@/features/market/data-access/use-sol-price'
import {
  BUY_OPTIONS,
  DEFAULT_BUY,
  estimate,
  estimateSale,
  formatTokenAmount,
  holdingFor,
  parseSolAmount,
  parseTokenAmount,
  sellUnits,
} from '@/features/market/estimate'
import { quoteLine, swapUrl } from '@/features/market/jupiter'
import type { Candidate } from '@/features/market/resolve'
import { formatUsd } from '@/features/scan/ui/format'
import { Button } from '@/features/ui/button'
import { FONT, useColors } from '@/features/ui/colors'
import { Press } from '@/features/ui/press'
import { Segmented } from '@/features/ui/segmented'
import { Txt } from '@/features/ui/text'

function BuyPanel({
  asset,
  assetUsd,
  onFocusAmount,
}: {
  asset: Candidate
  assetUsd: number
  /** Lets the sheet scroll the panel above the keyboard. */
  onFocusAmount: () => void
}) {
  const colors = useColors()
  const buy = useBuy(asset)
  const solUsd = useSolPrice().data?.usd
  const [choice, setChoice] = useState<bigint | 'custom'>(DEFAULT_BUY)
  const [customText, setCustomText] = useState('')
  const custom = choice === 'custom' ? parseSolAmount(customText) : undefined
  const lamports = choice === 'custom' ? (custom && 'lamports' in custom ? custom.lamports : undefined) : choice
  const preview = lamports === undefined ? undefined : estimate({ assetUsd, lamports, solUsd })
  const sol = (value: bigint) => String(Number(value) / 1e9)
  const mainnet = useJupiterQuote(asset.solanaMint, lamports).data

  const chip = (selected: boolean) => ({
    alignItems: 'center' as const,
    backgroundColor: selected ? colors.lime : 'transparent',
    borderColor: selected ? colors.lime : colors.line,
    borderRadius: 999,
    borderWidth: 1,
    flex: 1,
    height: 38,
    justifyContent: 'center' as const,
  })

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
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 6 }}>
        {BUY_OPTIONS.map((option) => {
          const selected = option === choice
          return (
            <Press
              accessibilityLabel={`${sol(option)} SOL`}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              disabled={buy.isPending}
              key={String(option)}
              onPress={() => {
                setChoice(option)
                buy.reset()
              }}
              style={chip(selected)}
            >
              <Txt style={{ color: selected ? colors.onLime : colors.ink, fontSize: 12 }} variant="mono">
                {sol(option)}
              </Txt>
            </Press>
          )
        })}
        <Press
          accessibilityLabel="Custom amount"
          accessibilityRole="radio"
          accessibilityState={{ selected: choice === 'custom' }}
          disabled={buy.isPending}
          onPress={() => {
            setChoice('custom')
            buy.reset()
          }}
          style={[chip(choice === 'custom'), { flex: 1.3 }]}
        >
          <Txt style={{ color: choice === 'custom' ? colors.onLime : colors.ink, fontSize: 13 }} variant="label">
            Custom
          </Txt>
        </Press>
      </View>
      {choice === 'custom' ? (
        <View style={{ gap: 6 }}>
          <View
            style={{
              alignItems: 'center',
              backgroundColor: colors.surface,
              borderColor: custom && 'error' in custom && customText ? colors.loss : colors.line,
              borderRadius: 14,
              borderWidth: 1,
              flexDirection: 'row',
              height: 48,
              paddingHorizontal: 14,
            }}
          >
            <TextInput
              accessibilityLabel="Amount in SOL"
              autoFocus
              editable={!buy.isPending}
              inputMode="decimal"
              keyboardType="decimal-pad"
              onFocus={onFocusAmount}
              onChangeText={(text) => {
                setCustomText(text)
                buy.reset()
              }}
              placeholder="0.02"
              placeholderTextColor={colors.faint}
              style={{ color: colors.ink, flex: 1, fontFamily: FONT.mono, fontSize: 17, padding: 0 }}
              value={customText}
            />
            <Txt tone="muted" variant="mono">
              SOL
            </Txt>
          </View>
          <Txt tone={custom && 'error' in custom && customText ? 'loss' : 'faint'} variant="caption">
            {custom && 'error' in custom && customText ? custom.error : 'Any amount from 0.001 to 0.05 SOL.'}
          </Txt>
        </View>
      ) : null}
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt tone="muted" variant="small">
            You pay
          </Txt>
          <Txt variant="mono">{lamports === undefined ? '…' : `${sol(lamports)} SOL`}</Txt>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt tone="muted" variant="small">
            You get about
          </Txt>
          <Txt variant="mono">{preview ? `${formatTokenAmount(preview.amount)} ${asset.symbol}` : '…'}</Txt>
        </View>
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
      </View>
      {mainnet && lamports !== undefined && asset.solanaMint ? (
        <Txt tone="muted" variant="caption">
          {`${quoteLine({ ...mainnet, lamports, symbol: asset.symbol })} `}
          <Txt
            accessibilityHint="Opens Jupiter in your browser. Nothing is signed here."
            accessibilityRole="link"
            onPress={() => void Linking.openURL(swapUrl(asset.solanaMint!))}
            tone="lime"
            variant="caption"
          >
            Open in Jupiter
          </Txt>
        </Txt>
      ) : null}
      <Button
        busy={buy.isPending}
        disabled={lamports === undefined}
        label={
          buy.isPending
            ? 'Waiting for your wallet…'
            : lamports === undefined
              ? 'Enter an amount'
              : preview
                ? `Buy ${formatTokenAmount(preview.amount)} ${asset.symbol}`
                : `Buy ${asset.symbol} for ${sol(lamports)} SOL`
        }
        onPress={() => lamports !== undefined && buy.mutate(lamports)}
        size="lg"
      />
      {buy.data ? (
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
          <Ionicons color={colors.mint} name="checkmark-circle" size={20} />
          <Txt style={{ flex: 1 }} variant="small">
            {`Bought ${formatTokenAmount(buy.data.amount)} ${asset.symbol}. `}
            <Txt
              accessibilityRole="link"
              onPress={() =>
                void Linking.openURL(`https://explorer.solana.com/tx/${buy.data.signature}?cluster=devnet`)
              }
              tone="lime"
              variant="small"
            >
              View on Solana Explorer
            </Txt>
          </Txt>
        </View>
      ) : buy.error ? (
        <Txt tone={/cancel/i.test(buy.error.message) ? 'muted' : 'loss'} variant="small">
          {/cancel/i.test(buy.error.message) ? 'Purchase cancelled.' : friendlyMessage(buy.error, buy.error.message)}
        </Txt>
      ) : null}
      <Txt tone="muted" variant="caption">
        Devnet mirror market: real prices, test settlement. The final amount uses the price at the moment you buy.
      </Txt>
    </View>
  )
}

const PERCENTS = [25, 50, 100] as const
const explorer = (signature: string) => `https://explorer.solana.com/tx/${signature}?cluster=devnet`

function SellPanel({
  asset,
  assetUsd,
  held,
  onFocusAmount,
  onSold,
}: {
  asset: Candidate
  assetUsd: number
  /** What the wallet holds, in exact base units. */
  held: bigint
  onFocusAmount: () => void
  /** Told when a sale lands, so the panel can stay up to show it even if nothing is left. */
  onSold: () => void
}) {
  const colors = useColors()
  const sell = useSell(asset)
  const solUsd = useSolPrice().data?.usd
  const [choice, setChoice] = useState<(typeof PERCENTS)[number] | 'custom'>(100)
  const [customText, setCustomText] = useState('')
  const custom = choice === 'custom' ? parseTokenAmount(customText, held) : undefined
  const units = choice === 'custom' ? (custom && 'units' in custom ? custom.units : undefined) : sellUnits(held, choice)
  const preview = units === undefined ? undefined : estimateSale({ assetUsd, solUsd, units })
  const amount = (value: bigint) => formatTokenAmount(Number(value) / 1e9)

  // Everything sold: show the receipt instead of a panel for selling nothing.
  if (sell.data && held === 0n) {
    return (
      <View
        style={{
          alignItems: 'center',
          backgroundColor: colors.limeWash,
          borderColor: colors.line,
          borderRadius: 22,
          borderWidth: 1,
          flexDirection: 'row',
          gap: 10,
          padding: 16,
        }}
      >
        <Ionicons color={colors.mint} name="checkmark-circle" size={22} />
        <Txt style={{ flex: 1 }} variant="small">
          {`Sold all your ${asset.symbol} for ${formatTokenAmount(Number(sell.data.lamports) / 1e9)} SOL. `}
          <Txt
            accessibilityRole="link"
            onPress={() => void Linking.openURL(explorer(sell.data.signature))}
            tone="lime"
            variant="small"
          >
            View on Solana Explorer
          </Txt>
        </Txt>
      </View>
    )
  }

  const chip = (selected: boolean) => ({
    alignItems: 'center' as const,
    backgroundColor: selected ? colors.lime : 'transparent',
    borderColor: selected ? colors.lime : colors.line,
    borderRadius: 999,
    borderWidth: 1,
    flex: 1,
    height: 38,
    justifyContent: 'center' as const,
  })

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
      <Txt tone="muted" variant="small">
        {`You hold ${amount(held)} ${asset.symbol}`}
      </Txt>
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 6 }}>
        {PERCENTS.map((percent) => (
          <Press
            accessibilityLabel={`Sell ${percent}%`}
            accessibilityRole="radio"
            accessibilityState={{ selected: choice === percent }}
            disabled={sell.isPending}
            key={percent}
            onPress={() => {
              setChoice(percent)
              sell.reset()
            }}
            style={chip(choice === percent)}
          >
            <Txt style={{ color: choice === percent ? colors.onLime : colors.ink, fontSize: 13 }} variant="mono">
              {percent === 100 ? 'All' : `${percent}%`}
            </Txt>
          </Press>
        ))}
        <Press
          accessibilityLabel="Custom amount"
          accessibilityRole="radio"
          accessibilityState={{ selected: choice === 'custom' }}
          disabled={sell.isPending}
          onPress={() => {
            setChoice('custom')
            sell.reset()
          }}
          style={[chip(choice === 'custom'), { flex: 1.3 }]}
        >
          <Txt style={{ color: choice === 'custom' ? colors.onLime : colors.ink, fontSize: 13 }} variant="label">
            Custom
          </Txt>
        </Press>
      </View>
      {choice === 'custom' ? (
        <View style={{ gap: 6 }}>
          <View
            style={{
              alignItems: 'center',
              backgroundColor: colors.surface,
              borderColor: custom && 'error' in custom && customText ? colors.loss : colors.line,
              borderRadius: 14,
              borderWidth: 1,
              flexDirection: 'row',
              height: 48,
              paddingHorizontal: 14,
            }}
          >
            <TextInput
              accessibilityLabel={`Amount of ${asset.symbol} to sell`}
              autoFocus
              editable={!sell.isPending}
              inputMode="decimal"
              keyboardType="decimal-pad"
              onChangeText={(text) => {
                setCustomText(text)
                sell.reset()
              }}
              onFocus={onFocusAmount}
              placeholder={amount(held / 2n)}
              placeholderTextColor={colors.faint}
              style={{ color: colors.ink, flex: 1, fontFamily: FONT.mono, fontSize: 17, padding: 0 }}
              value={customText}
            />
            <Txt tone="muted" variant="mono">
              {asset.symbol}
            </Txt>
          </View>
          {custom && 'error' in custom && customText ? (
            <Txt tone="loss" variant="caption">
              {custom.error}
            </Txt>
          ) : null}
        </View>
      ) : null}
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt tone="muted" variant="small">
            You sell
          </Txt>
          <Txt variant="mono">{units === undefined ? '…' : `${amount(units)} ${asset.symbol}`}</Txt>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt tone="muted" variant="small">
            You get about
          </Txt>
          <Txt variant="mono">{preview ? `${formatTokenAmount(preview.sol)} SOL` : '…'}</Txt>
        </View>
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
      </View>
      <Button
        busy={sell.isPending}
        disabled={units === undefined}
        label={
          sell.isPending
            ? 'Waiting for your wallet…'
            : units === undefined
              ? 'Enter an amount'
              : `Sell ${amount(units)} ${asset.symbol}`
        }
        onPress={() => units !== undefined && sell.mutate(units, { onSuccess: onSold })}
        size="lg"
      />
      {sell.data ? (
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
          <Ionicons color={colors.mint} name="checkmark-circle" size={20} />
          <Txt style={{ flex: 1 }} variant="small">
            {`Sold for ${formatTokenAmount(Number(sell.data.lamports) / 1e9)} SOL. `}
            <Txt
              accessibilityRole="link"
              onPress={() => void Linking.openURL(explorer(sell.data.signature))}
              tone="lime"
              variant="small"
            >
              View on Solana Explorer
            </Txt>
          </Txt>
        </View>
      ) : sell.error ? (
        <Txt tone={/cancel/i.test(sell.error.message) ? 'muted' : 'loss'} variant="small">
          {/cancel/i.test(sell.error.message) ? 'Sale cancelled.' : friendlyMessage(sell.error, sell.error.message)}
        </Txt>
      ) : null}
      <Txt tone="muted" variant="caption">
        Selling burns your devnet copy and pays test SOL at the live price, up to 0.25 SOL a sale.
      </Txt>
    </View>
  )
}

/** Buy, or sell what you hold: Sell only appears once the wallet holds this token. */
export function TradePanel({
  asset,
  assetUsd,
  initialSide = 'buy',
  onFocusAmount,
}: {
  asset: Candidate
  assetUsd: number
  initialSide?: 'buy' | 'sell'
  onFocusAmount: () => void
}) {
  const holding = holdingFor(useHoldings().data?.holdings ?? [], asset)
  const held = holding ? BigInt(holding.units) : 0n
  const [side, setSide] = useState<'buy' | 'sell'>(initialSide)
  const [sold, setSold] = useState(false)
  // After selling everything, stay on Sell to show the receipt until the sheet closes.
  const showing = held > 0n || sold ? side : 'buy'

  return (
    <View style={{ gap: 10 }}>
      {held > 0n ? (
        <Segmented
          onChange={setSide}
          options={[
            { label: 'Buy', value: 'buy' },
            { label: 'Sell', value: 'sell' },
          ]}
          value={showing}
        />
      ) : null}
      {showing === 'sell' ? (
        <SellPanel
          asset={asset}
          assetUsd={assetUsd}
          held={held}
          onFocusAmount={onFocusAmount}
          onSold={() => setSold(true)}
        />
      ) : (
        <BuyPanel asset={asset} assetUsd={assetUsd} onFocusAmount={onFocusAmount} />
      )}
    </View>
  )
}
