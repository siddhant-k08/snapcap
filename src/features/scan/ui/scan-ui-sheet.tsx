import Ionicons from '@expo/vector-icons/Ionicons'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useEffect, useState } from 'react'
import { Linking, Modal, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Path } from 'react-native-svg'

import { formatAge, formatCompactUsd, sparklinePath, verdict, type Verdict } from '@/features/market/asset'
import { CHECKED, useAssetDetails } from '@/features/market/data-access/use-asset-details'
import { BUY_LAMPORTS, useBuy } from '@/features/market/data-access/use-buy'
import { useMarket } from '@/features/market/data-access/use-market'
import { useRecordScan } from '@/features/market/data-access/use-spotted'
import type { Ranked } from '@/features/market/rank'
import type { Candidate } from '@/features/market/resolve'
import { formatChange, formatUsd } from '@/features/scan/ui/format'
import type { Selection } from '@/features/scan/ui/scan-ui-label'
import { Avatar } from '@/features/ui/avatar'
import { Button } from '@/features/ui/button'
import { useColors } from '@/features/ui/colors'
import { Pill } from '@/features/ui/pill'
import { Txt } from '@/features/ui/text'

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

function BuyPanel({ asset }: { asset: Candidate }) {
  const colors = useColors()
  const buy = useBuy(asset)
  const sol = Number(BUY_LAMPORTS) / 1e9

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
      <Button
        busy={buy.isPending}
        label={buy.isPending ? 'Waiting for your wallet…' : `Buy ${asset.symbol} for ${sol} SOL`}
        onPress={() => buy.mutate()}
        size="lg"
      />
      {buy.data ? (
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
          <Ionicons color={colors.mint} name="checkmark-circle" size={20} />
          <Txt style={{ flex: 1 }} variant="small">
            {`Bought ${buy.data.amount.toPrecision(4)} ${asset.symbol}. `}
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
          {/cancel/i.test(buy.error.message) ? 'Purchase cancelled.' : buy.error.message}
        </Txt>
      ) : null}
      <Txt tone="muted" variant="caption">
        Devnet mirror market: real prices, test settlement.
      </Txt>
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

  return (
    <Modal animationType="slide" onRequestClose={onClose} statusBarTranslucent transparent visible>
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
              <Txt tone={price!.change24h! >= 0 ? 'gain' : 'loss'} variant="mono">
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
          {price?.usd ? <BuyPanel asset={best} /> : null}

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
              </View>
              {own.reasons.length ? (
                <Txt tone="loss" variant="small">
                  {own.reasons.join(' · ')}
                </Txt>
              ) : null}
              {lookalikes > 0 ? (
                <>
                  <SectionTitle>{`${lookalikes} lookalikes`}</SectionTitle>
                  <Txt tone="muted" variant="small">
                    {`Top ${ranked.length} checked by liquidity, age, holders and GeckoTerminal score. ${riskyChecked} look risky.`}
                  </Txt>
                  <View>
                    {ranked.slice(0, CHECKED).map((token) => (
                      <TokenRow
                        isOriginal={token.address === report.data?.original?.address}
                        key={token.address}
                        name={names.get(token.address) ?? token.address}
                        token={token}
                      />
                    ))}
                  </View>
                </>
              ) : null}
            </>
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
    </Modal>
  )
}
