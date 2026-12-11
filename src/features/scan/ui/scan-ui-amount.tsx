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
            <Txt style={{ color: choice === percent ? colors.onLime : colors.ink, fontSize: 13 }} variant="mono">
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
              style={{ color: colors.ink, flex: 1, fontFamily: FONT.mono, fontSize: 17, padding: 0 }}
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
