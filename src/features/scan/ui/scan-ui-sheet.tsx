import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useEffect, useState } from 'react'
import { Image, Linking, Modal, Pressable, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'

import { formatAge, formatCompactUsd, sparklinePath, verdict, type Verdict } from '@/features/market/asset'
import { CHECKED, useAssetDetails } from '@/features/market/data-access/use-asset-details'
import { BUY_LAMPORTS, useBuy } from '@/features/market/data-access/use-buy'
import { useMarket } from '@/features/market/data-access/use-market'
import { useRecordScan } from '@/features/market/data-access/use-spotted'
import type { Ranked } from '@/features/market/rank'
import type { Candidate } from '@/features/market/resolve'
import { formatChange, formatUsd } from '@/features/scan/ui/format'
import type { Selection } from '@/features/scan/ui/scan-ui-label'

const GREEN = '#16a34a'
const RED = '#dc2626'
const AMBER = '#d97706'
const GREY = '#737373'
const CHART_HEIGHT = 56

const VERDICT_COLOR: Record<Verdict['label'], string> = { Lookalike: AMBER, Original: GREEN, Unverified: GREY }

function Sparkline({ closes }: { closes: number[] }) {
  const [width, setWidth] = useState(0)
  const color = closes[closes.length - 1] >= closes[0] ? GREEN : RED

  return (
    <View onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)} style={{ height: CHART_HEIGHT }}>
      {width > 0 ? (
        <Svg height={CHART_HEIGHT} width={width}>
          <Path
            d={sparklinePath(closes, width, CHART_HEIGHT - 4)}
            fill="none"
            stroke={color}
            strokeLinejoin="round"
            strokeWidth={2}
            transform="translate(0 2)"
          />
        </Svg>
      ) : null}
    </View>
  )
}

function Pill({ color, label }: { color: string; label: string }) {
  return (
    <Text
      className="self-start overflow-hidden rounded-full px-3 py-1 text-sm font-bold text-white"
      style={{ backgroundColor: color }}
    >
      {label}
    </Text>
  )
}

function TokenRow({ isOriginal, name, token }: { isOriginal: boolean; name: string; token: Ranked }) {
  return (
    <View className="flex-row items-center gap-3 py-2">
      <View
        accessibilityLabel={token.risky ? 'Risky' : 'No red flags'}
        style={{ backgroundColor: token.risky ? RED : GREEN, borderRadius: 5, height: 10, width: 10 }}
      />
      <View className="flex-1">
        <Text className="text-base font-semibold text-neutral-900 dark:text-white" numberOfLines={1}>
          {name}
          {isOriginal ? <Text style={{ color: GREEN }}> Original</Text> : null}
        </Text>
        <Text className="text-sm text-neutral-500" numberOfLines={1}>
          {token.address.slice(0, 4)}…{token.address.slice(-4)} · {formatAge(token.createdAt)} old
        </Text>
      </View>
      <Text className="text-sm text-neutral-500">{formatCompactUsd(token.liquidityUsd)}</Text>
    </View>
  )
}

function BuyPanel({ asset }: { asset: Candidate }) {
  const buy = useBuy(asset)
  const sol = Number(BUY_LAMPORTS) / 1e9

  return (
    <View className="gap-2 rounded-2xl p-4" style={{ backgroundColor: 'rgba(22,163,74,0.08)' }}>
      <Pressable
        accessibilityRole="button"
        className="items-center rounded-full py-3 active:opacity-70"
        disabled={buy.isPending}
        onPress={() => buy.mutate()}
        style={{ backgroundColor: buy.isPending ? GREY : GREEN }}
      >
        <Text className="text-base font-bold text-white">
          {buy.isPending ? 'Buying…' : `Buy ${asset.symbol} with ${sol} SOL`}
        </Text>
      </Pressable>
      {buy.data ? (
        <Text className="text-sm text-neutral-700 dark:text-neutral-300">
          {`Bought ${buy.data.amount.toPrecision(4)} ${asset.symbol}. `}
          <Text
            accessibilityRole="link"
            className="underline"
            onPress={() => void Linking.openURL(`https://explorer.solana.com/tx/${buy.data.signature}?cluster=devnet`)}
          >
            View on Solana Explorer
          </Text>
        </Text>
      ) : buy.error ? (
        <Text className="text-sm" style={{ color: RED }}>
          {/cancel/i.test(buy.error.message) ? 'Purchase cancelled.' : buy.error.message}
        </Text>
      ) : null}
      <Text className="text-xs text-neutral-500">Devnet mirror market: real prices, test settlement.</Text>
    </View>
  )
}

function SectionTitle({ children }: { children: string }) {
  return <Text className="pt-4 text-lg font-bold text-neutral-900 dark:text-white">{children}</Text>
}

function Link({ label, url }: { label: string; url: string }) {
  return (
    <Text
      accessibilityRole="link"
      className="text-sm text-neutral-500 underline"
      onPress={() => void Linking.openURL(url)}
    >
      {label}
    </Text>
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
  const { candidates, price } = useMarket(query)
  const { chart, report } = useAssetDetails(query, candidates, best)
  const { bottom } = useSafeAreaInsets()

  const change = formatChange(price?.change24h)
  const names = new Map((candidates ?? []).map((c: Candidate) => [c.solanaMint, `${c.symbol} · ${c.name}`]))
  const ranked = report.data?.ranked ?? []
  const own = report.data && best.solanaMint ? verdict(report.data, best.solanaMint) : undefined
  const lookalikes = Math.max(0, (candidates?.length ?? 1) - 1)
  const riskyChecked = ranked.filter((t) => t.risky && t.address !== report.data?.original?.address).length

  return (
    <Modal animationType="slide" onRequestClose={onClose} transparent visible>
      <Pressable accessibilityLabel="Close" className="flex-1" onPress={onClose} />
      <View className="rounded-t-3xl bg-white dark:bg-neutral-900" style={{ maxHeight: '85%' }}>
        <ScrollView contentContainerStyle={{ gap: 8, padding: 24, paddingBottom: bottom + 24 }}>
          <View className="flex-row items-center gap-3">
            {best.image ? (
              <Image source={{ uri: best.image }} style={{ borderRadius: 20, height: 40, width: 40 }} />
            ) : null}
            <View className="flex-1">
              <Text className="text-2xl font-bold text-neutral-900 dark:text-white" numberOfLines={1}>
                {best.name}
              </Text>
              <Text className="text-base text-neutral-500">
                {best.symbol}
                {best.issuer ? ` by ${best.issuer}` : ''}
              </Text>
            </View>
          </View>

          <View className="flex-row items-baseline gap-2">
            <Text className="font-bold text-neutral-900 dark:text-white" style={{ fontSize: 32, lineHeight: 40 }}>
              {formatUsd(price?.usd)}
            </Text>
            {change ? (
              <Text className="text-lg" style={{ color: price!.change24h! >= 0 ? GREEN : RED }}>
                {change} 24h
              </Text>
            ) : null}
          </View>
          {chart.data && chart.data.length > 1 ? (
            <View className="gap-1">
              <Sparkline closes={chart.data} />
              <Text className="text-xs text-neutral-500">7 days</Text>
            </View>
          ) : null}
          {price?.usd ? <BuyPanel asset={best} /> : null}

          {query.kind === 'asset' ? (
            <>
              <Pill color={GREEN} label="Tokenized real-world asset" />
              <SectionTitle>{`${candidates?.length ?? 0} tokenized versions`}</SectionTitle>
              {(candidates ?? []).map((c) => (
                <View className="flex-row items-center justify-between py-1" key={c.coinId ?? c.solanaMint}>
                  <Text className="flex-1 text-base text-neutral-900 dark:text-white" numberOfLines={1}>
                    {c.symbol} · {c.issuer ?? c.name}
                  </Text>
                  <Text className="text-sm" style={{ color: c.solanaMint ? GREEN : GREY }}>
                    {c.solanaMint ? 'On Solana' : 'Other chains'}
                  </Text>
                </View>
              ))}
            </>
          ) : report.isPending ? (
            <Text className="text-base text-neutral-500">Checking liquidity, age and holders…</Text>
          ) : own ? (
            <>
              <Pill color={VERDICT_COLOR[own.label]} label={own.label} />
              {own.reasons.length ? (
                <Text className="text-base" style={{ color: RED }}>
                  {own.reasons.join(' · ')}
                </Text>
              ) : null}
              {lookalikes > 0 ? (
                <>
                  <SectionTitle>{`${lookalikes} lookalikes`}</SectionTitle>
                  <Text className="text-sm text-neutral-500">
                    {`Top ${ranked.length} checked by liquidity, age, holders and GeckoTerminal score. ${riskyChecked} look risky.`}
                  </Text>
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
            </>
          ) : null}

          {best.solanaMint ? (
            <Text className="pt-2 text-xs text-neutral-500" selectable>
              {best.solanaMint}
            </Text>
          ) : null}
          <View className="gap-1 pt-2">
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
