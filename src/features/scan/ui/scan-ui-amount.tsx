import Ionicons from '@expo/vector-icons/Ionicons'
import { TextInput, View } from 'react-native'

import { formatTokenAmount, parseTokenAmount, sellUnits } from '@/features/market/estimate'
import { FONT, useColors } from '@/features/ui/colors'
import { Press } from '@/features/ui/press'
import { Txt } from '@/features/ui/text'

const PERCENTS = [25, 50, 100] as const
export type Share = (typeof PERCENTS)[number] | 'custom'

/** The chosen share of a holding in base units; `error` only once something was typed. */
export function shareUnits(choice: Share, text: string, held: bigint, action: 'sell' | 'stake') {
  if (choice !== 'custom') return { error: undefined, units: sellUnits(held, choice) }
  const custom = parseTokenAmount(text, held, action)
  return 'units' in custom
    ? { error: undefined, units: custom.units }
    : { error: text ? custom.error : undefined, units: undefined }
}

/** Amount chips: selected means an ink ring, never the accent, which is kept for the button under them. */
export function useChipStyle() {
  const colors = useColors()
  return (selected: boolean) => ({
    alignItems: 'center' as const,
    backgroundColor: colors.bg,
    borderColor: selected ? colors.ink : colors.bg,
    borderRadius: 10,
    borderWidth: 1,
    flex: 1,
    height: 40,
    justifyContent: 'center' as const,
  })
}

/** What goes in and what comes out, side by side. */
export function AmountBoxes({ from, to }: { from: [value: string, unit: string]; to: [value: string, unit: string] }) {
  const colors = useColors()
  const box = ([value, unit]: [string, string]) => (
    <View
      accessible
      accessibilityLabel={`${value} ${unit}`}
      style={{
        alignItems: 'center',
        backgroundColor: colors.bg,
        borderRadius: 10,
        flex: 1,
        flexDirection: 'row',
        gap: 6,
        height: 52,
        justifyContent: 'space-between',
        paddingHorizontal: 12,
      }}
    >
      <Txt
        adjustsFontSizeToFit
        numberOfLines={1}
        style={{ flexShrink: 1, fontSize: 22, lineHeight: 28 }}
        variant="mono"
      >
        {value}
      </Txt>
      <Txt numberOfLines={1} tone="muted" variant="small">
        {unit}
      </Txt>
    </View>
  )
  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
      {box(from)}
      <Ionicons color={colors.muted} name="arrow-forward" size={16} />
      {box(to)}
    </View>
  )
}

/** 25%, 50%, All or a typed amount of a token you hold. */
export function ShareAmountPicker({
  action,
  busy,
  choice,
  error,
  held,
  onChoice,
  onFocusAmount,
  onText,
  symbol,
  text,
}: {
  action: 'Sell' | 'Stake'
  busy: boolean
  choice: Share
  error: string | undefined
  held: bigint
  onChoice: (choice: Share) => void
  onFocusAmount: () => void
  onText: (text: string) => void
  symbol: string
  text: string
}) {
  const colors = useColors()
  const chip = useChipStyle()

  return (
    <>
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 6 }}>
        {PERCENTS.map((percent) => (
          <Press
            accessibilityLabel={`${action} ${percent}%`}
            accessibilityRole="radio"
            accessibilityState={{ selected: choice === percent }}
            disabled={busy}
            key={percent}
            onPress={() => onChoice(percent)}
            style={chip(choice === percent)}
          >
            <Txt style={{ color: colors.ink, fontSize: 13 }} variant="mono">
              {percent === 100 ? 'All' : `${percent}%`}
            </Txt>
          </Press>
        ))}
        <Press
          accessibilityLabel="Custom amount"
          accessibilityRole="radio"
          accessibilityState={{ selected: choice === 'custom' }}
          disabled={busy}
          onPress={() => onChoice('custom')}
          style={[chip(choice === 'custom'), { flex: 1.3 }]}
        >
          <Txt style={{ color: colors.ink, fontSize: 13 }} variant="label">
            Custom
          </Txt>
        </Press>
      </View>
      {choice === 'custom' ? (
        <View style={{ gap: 6 }}>
          <View
            style={{
              alignItems: 'center',
              backgroundColor: colors.bg,
              borderColor: error ? colors.loss : colors.line,
              borderRadius: 14,
              borderWidth: 1,
              flexDirection: 'row',
              height: 48,
              paddingHorizontal: 14,
            }}
          >
            <TextInput
              accessibilityLabel={`Amount of ${symbol} to ${action.toLowerCase()}`}
              autoFocus
              editable={!busy}
              inputMode="decimal"
              keyboardType="decimal-pad"
              onChangeText={onText}
              onFocus={onFocusAmount}
              placeholder={formatTokenAmount(Number(held / 2n) / 1e9)}
              placeholderTextColor={colors.faint}
              style={{ color: colors.ink, flex: 1, fontFamily: FONT.medium, fontSize: 17, padding: 0 }}
              value={text}
            />
            <Txt tone="muted" variant="mono">
              {symbol}
            </Txt>
          </View>
          {error ? (
            <Txt tone="loss" variant="caption">
              {error}
            </Txt>
          ) : null}
        </View>
      ) : null}
    </>
  )
}
