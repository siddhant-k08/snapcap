import Ionicons from '@expo/vector-icons/Ionicons'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useEffect, useRef, useState } from 'react'
import {
  KeyboardAvoidingView,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  TextInput,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Path } from 'react-native-svg'

import { formatAge, formatCompactUsd, sparklinePath, verdict, type Verdict } from '@/features/market/asset'
import { CHECKED, useAssetDetails } from '@/features/market/data-access/use-asset-details'
import { useBuy } from '@/features/market/data-access/use-buy'
import { useSolPrice } from '@/features/market/data-access/use-sol-price'
import { BUY_OPTIONS, DEFAULT_BUY, estimate, formatTokenAmount, parseSolAmount } from '@/features/market/estimate'
import { useMarket } from '@/features/market/data-access/use-market'
import { useRecordScan } from '@/features/market/data-access/use-spotted'
import { type Ranked, trustFactors } from '@/features/market/rank'
import type { Candidate } from '@/features/market/resolve'
import { formatChange, formatUsd, plural } from '@/features/scan/ui/format'
import type { Selection } from '@/features/scan/ui/scan-ui-label'
import { Avatar } from '@/features/ui/avatar'
import { Button } from '@/features/ui/button'
import { FONT, useColors } from '@/features/ui/colors'
import { Pill } from '@/features/ui/pill'
import { Press } from '@/features/ui/press'
import { Txt } from '@/features/ui/text'
import { friendlyMessage } from '@/features/core/errors'

const CHART_HEIGHT = 64

const VERDICT_ICON: Record<Verdict['label'], 'help-circle' | 'shield-checkmark' | 'warning'> = {
  Lookalike: 'warning',
  Original: 'shield-checkmark',
  Unverified: 'help-circle',
}

function Sparkline({ closes }: { closes: number[] }) {
  const colors = useColors()
  const [width, setWidth] = useState(0)
  const color = closes[closes.length - 1] >= closes[0] ? colors.gain : colors.loss
  const path = width > 0 ? sparklinePath(closes, width - 8, CHART_HEIGHT - 12) : ''
  // The path ends at the last close; mirror its maths to place the end dot.
  const min = Math.min(...closes)
  const max = Math.max(...closes)
  const last = closes[closes.length - 1]
  const endY = 6 + (CHART_HEIGHT - 12) * (1 - (max === min ? 0.5 : (last - min) / (max - min)))

  return (
    <View onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)} style={{ height: CHART_HEIGHT }}>
      {width > 0 ? (
        <Svg height={CHART_HEIGHT} width={width}>
          <Path
            d={path}
            fill="none"
            stroke={color}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2.5}
            transform="translate(4 6)"
          />
          <Circle cx={width - 4} cy={endY} fill={color} r={4} />
        </Svg>
      ) : null}
    </View>
  )
}

function TokenRow({ isOriginal, name, token }: { isOriginal: boolean; name: string; token: Ranked }) {
  const colors = useColors()
  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12, paddingVertical: 10 }}>
      <Ionicons
        accessibilityLabel={token.risky ? 'Risky' : 'No red flags'}
        color={token.risky ? colors.loss : colors.gain}
        name={token.risky ? 'alert-circle' : 'checkmark-circle'}
        size={20}
      />
      <View style={{ flex: 1 }}>
        <Txt numberOfLines={1} variant="label">
          {name}
          {isOriginal ? (
            <Txt tone="lime" variant="label">
              {'  Original'}
            </Txt>
          ) : null}
        </Txt>
        <Txt numberOfLines={1} tone="muted" variant="mono" style={{ fontSize: 12 }}>
          {token.address.slice(0, 4)}…{token.address.slice(-4)} · {formatAge(token.createdAt)} old
        </Txt>
      </View>
      <Txt tone="muted" variant="mono" style={{ fontSize: 13 }}>
        {formatCompactUsd(token.liquidityUsd)}
      </Txt>
    </View>
  )
}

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

/** Liquidity, age and holder spread for one token, as the ranking sees them. */
function TrustBars({ token }: { token: Ranked }) {
  const colors = useColors()
  const factors = trustFactors(token)
  const rows: [string, number, string][] = [
    ['Liquidity', factors.liquidity, formatCompactUsd(token.liquidityUsd)],
    ['Age', factors.age, token.createdAt ? `${formatAge(token.createdAt)} old` : 'Unknown'],
    [
      'Holders',
      factors.holders,
      token.top10Percent === undefined ? 'Unknown' : `Top 10 hold ${Math.round(token.top10Percent)}%`,
    ],
  ]

  return (
    <View style={{ gap: 10 }}>
      {rows.map(([label, value, detail]) => (
        <View key={label} style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt tone="muted" variant="small">
              {label}
            </Txt>
            <Txt tone="muted" variant="caption">
              {detail}
            </Txt>
          </View>
          <View style={{ backgroundColor: colors.raised, borderRadius: 3, height: 6, overflow: 'hidden' }}>
            <View
              style={{
                backgroundColor: value >= 0.66 ? colors.gain : value >= 0.33 ? colors.warn : colors.loss,
                height: 6,
                width: `${Math.max(4, Math.round(value * 100))}%`,
              }}
            />
          </View>
        </View>
      ))}
    </View>
  )
}

function SectionTitle({ children }: { children: string }) {
  return (
    <Txt style={{ paddingTop: 10 }} variant="heading">
      {children}
    </Txt>
  )
}

function Link({ label, url }: { label: string; url: string }) {
  return (
    <Txt
      accessibilityRole="link"
      onPress={() => void Linking.openURL(url)}
      tone="muted"
      variant="caption"
      style={{ textDecorationLine: 'underline' }}
    >
      {label}
    </Txt>
  )
}

export function ScanUiSheet({
  onClose,
  record = true,
  selection,
}: {
  onClose: () => void
  /** False when reopening a scan from the feed, so it is not added twice. */
  record?: boolean
  selection: Selection
}) {
  const { best, query } = selection
  const { account } = useMobileWallet()
  const { mutate: recordScan } = useRecordScan()
  // Recorded once per opening; the selection does not change while the sheet is open.
  useEffect(() => {
    if (record) recordScan({ best, query, wallet: account?.address })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const { candidates, isPending, price } = useMarket(query)
  const { chart, report } = useAssetDetails(query, candidates, best)
  const { bottom } = useSafeAreaInsets()
  const colors = useColors()

  const change = formatChange(price?.change24h)
  const names = new Map((candidates ?? []).map((c: Candidate) => [c.solanaMint, `${c.symbol} · ${c.name}`]))
  const ranked = report.data?.ranked ?? []
  const own = report.data && best.solanaMint ? verdict(report.data, best.solanaMint) : undefined
  const lookalikes = Math.max(0, (candidates?.length ?? 1) - 1)
  const riskyChecked = ranked.filter((t) => t.risky && t.address !== report.data?.original?.address).length
  const ownToken = ranked.find((t) => t.address === best.solanaMint)
  const [showLookalikes, setShowLookalikes] = useState(false)
  const scroll = useRef<ScrollViewInstance>(null)
  const buyY = useRef(0)

  return (
    <Modal animationType="slide" onRequestClose={onClose} statusBarTranslucent transparent visible>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <Pressable
          accessibilityLabel="Close"
          onPress={onClose}
          style={{ backgroundColor: 'rgba(0,0,0,0.55)', flex: 1 }}
        />
        <View
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.line,
            borderTopLeftRadius: 32,
            borderTopRightRadius: 32,
            borderWidth: 1,
            maxHeight: '88%',
          }}
        >
          <View style={{ alignItems: 'center', paddingTop: 10 }}>
            <View style={{ backgroundColor: colors.faint, borderRadius: 2, height: 4, opacity: 0.6, width: 40 }} />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            ref={scroll}
            contentContainerStyle={{ gap: 14, padding: 22, paddingBottom: bottom + 28 }}
            showsVerticalScrollIndicator={false}
          >
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: 14 }}>
              <Avatar image={best.image} size={52} symbol={best.symbol} />
              <View style={{ flex: 1 }}>
                <Txt numberOfLines={1} variant="title">
                  {best.name}
                </Txt>
                <Txt tone="muted">
                  {best.symbol}
                  {best.issuer ? ` by ${best.issuer}` : ''}
                </Txt>
              </View>
            </View>

            <View style={{ alignItems: 'baseline', flexDirection: 'row', gap: 10 }}>
              <Txt variant="monoLarge">{price?.usd === undefined && isPending ? '…' : formatUsd(price?.usd)}</Txt>
              {change ? (
                <Txt tone={(price?.change24h ?? 0) >= 0 ? 'gain' : 'loss'} variant="mono">
                  {change} 24h
                </Txt>
              ) : null}
            </View>
            {chart.data && chart.data.length > 1 ? (
              <View style={{ gap: 2 }}>
                <Sparkline closes={chart.data} />
                <Txt tone="faint" variant="caption">
                  Last 7 days
                </Txt>
              </View>
            ) : null}
            {query.kind === 'asset' ? (
              <>
                <Pill tone="lime">Tokenized real-world asset</Pill>
                <SectionTitle>{`${candidates?.length ?? 0} tokenized versions`}</SectionTitle>
                {(candidates ?? []).map((c) => (
                  <View
                    key={c.coinId ?? c.solanaMint}
                    style={{
                      alignItems: 'center',
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      paddingVertical: 4,
                    }}
                  >
                    <Txt numberOfLines={1} style={{ flex: 1 }} variant="label">
                      {c.symbol} · {c.issuer ?? c.name}
                    </Txt>
                    <Txt tone={c.solanaMint ? 'mint' : 'muted'} variant="caption">
                      {c.solanaMint ? 'On Solana' : 'Other chains'}
                    </Txt>
                  </View>
                ))}
              </>
            ) : report.isPending ? (
              <Txt tone="muted">Checking liquidity, age and holders…</Txt>
            ) : own ? (
              <>
                <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10 }}>
                  <Ionicons
                    color={
                      own.label === 'Original' ? colors.gain : own.label === 'Lookalike' ? colors.warn : colors.muted
                    }
                    name={VERDICT_ICON[own.label]}
                    size={26}
                  />
                  <Txt variant="heading">{own.label}</Txt>
                  {lookalikes > 0 ? (
                    <Txt style={{ flex: 1 }} tone="muted" variant="small">
                      {`${plural(lookalikes, 'lookalike')}, ${riskyChecked} risky`}
                    </Txt>
                  ) : null}
                </View>
                {own.reasons.length ? (
                  <Txt tone="loss" variant="small">
                    {own.reasons.join(', ')}
                  </Txt>
                ) : null}
                {ownToken ? <TrustBars token={ownToken} /> : null}
              </>
            ) : null}

            {price?.usd ? (
              <View
                onLayout={({ nativeEvent }) => {
                  buyY.current = nativeEvent.layout.y
                }}
              >
                <BuyPanel
                  asset={best}
                  assetUsd={price.usd}
                  onFocusAmount={() => scroll.current?.scrollTo({ animated: true, y: Math.max(0, buyY.current - 12) })}
                />
              </View>
            ) : null}

            {query.kind !== 'asset' && lookalikes > 0 && ranked.length ? (
              <View>
                <Press
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showLookalikes }}
                  onPress={() => setShowLookalikes((open) => !open)}
                  style={{ alignItems: 'center', flexDirection: 'row', gap: 8, paddingVertical: 8 }}
                >
                  <Txt style={{ flex: 1 }} variant="heading">
                    {plural(lookalikes, 'lookalike')}
                  </Txt>
                  <Ionicons color={colors.muted} name={showLookalikes ? 'chevron-up' : 'chevron-down'} size={20} />
                </Press>
                {showLookalikes ? (
                  <>
                    <Txt tone="muted" variant="small">
                      {`Top ${ranked.length} checked by liquidity, age, holders and GeckoTerminal score.`}
                    </Txt>
                    {ranked.slice(0, CHECKED).map((token) => (
                      <TokenRow
                        isOriginal={token.address === report.data?.original?.address}
                        key={token.address}
                        name={names.get(token.address) ?? token.address}
                        token={token}
                      />
                    ))}
                  </>
                ) : null}
              </View>
            ) : null}

            {best.solanaMint ? (
              <Txt selectable style={{ paddingTop: 6 }} tone="faint" variant="mono">
                {best.solanaMint}
              </Txt>
            ) : null}
            <View style={{ gap: 4, paddingTop: 4 }}>
              <Link label="Data provided by CoinGecko" url="https://www.coingecko.com" />
              {best.solanaMint ? (
                <Link label="On-chain data provided by GeckoTerminal" url="https://www.geckoterminal.com" />
              ) : null}
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}
