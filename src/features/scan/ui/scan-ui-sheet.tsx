import Ionicons from '@expo/vector-icons/Ionicons'
import { useEffect, useRef, useState } from 'react'
import {
  KeyboardAvoidingView,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { formatAge, formatCompactUsd, verdict, type Verdict } from '@/features/market/asset'
import { CHECKED, useAssetDetails, useStats } from '@/features/market/data-access/use-asset-details'
import { useMarket } from '@/features/market/data-access/use-market'
import { useRecordScan } from '@/features/market/data-access/use-spotted'
import type { Ranked } from '@/features/market/rank'
import { type Candidate, withMint } from '@/features/market/resolve'
import { statRows } from '@/features/market/stats'
import { formatChange, formatUsd, plural } from '@/features/scan/ui/format'
import type { Selection } from '@/features/scan/ui/scan-ui-label'
import { ScanUiShare } from '@/features/scan/ui/scan-ui-share'
import { ScanUiStats } from '@/features/scan/ui/scan-ui-stats'
import { type Side, TradePanel } from '@/features/scan/ui/scan-ui-trade'
import { Sparkline } from '@/features/scan/ui/sparkline'
import { Avatar } from '@/features/ui/avatar'
import { useColors } from '@/features/ui/colors'
import { Pill } from '@/features/ui/pill'
import { Press } from '@/features/ui/press'
import { Txt } from '@/features/ui/text'
import { useWallet } from '@/features/wallet/data-access/use-wallet'

const VERDICT_ICON: Record<Verdict['label'], 'help-circle' | 'shield-checkmark' | 'warning'> = {
  Lookalike: 'warning',
  Original: 'shield-checkmark',
  Unverified: 'help-circle',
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
            <Txt tone="link" variant="label">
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
  initialSide = 'buy',
  record = true,
  selection,
}: {
  /** Open on the Sell or Stake side, as when tapping a holding in the Wallet. */
  initialSide?: Side
  onClose: () => void
  /** False when reopening a scan from the feed, so it is not added twice. */
  record?: boolean
  selection: Selection
}) {
  const { query } = selection
  const { account } = useWallet()
  const { mutate: recordScan } = useRecordScan()
  // Recorded once per opening; the selection does not change while the sheet is open.
  useEffect(() => {
    if (record) recordScan({ best: selection.best, query, wallet: account?.address })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const { candidates, isPending, price } = useMarket(query)
  // A coin picked from Search has no mint yet; the resolver looks it up, so chart and checks can use it.
  const best = withMint(selection.best, candidates)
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
  const stats = useStats(best).data
  const high = stats ? statRows(stats).find((row) => row.label === 'All-time high')?.value : undefined
  const facts =
    ownToken && query.kind !== 'asset'
      ? [
          { label: 'Liquidity', value: formatCompactUsd(ownToken.liquidityUsd) },
          { label: 'Age', value: ownToken.createdAt ? formatAge(ownToken.createdAt) : 'Unknown' },
          {
            label: 'Top 10 hold',
            value: ownToken.top10Percent === undefined ? 'Unknown' : `${Math.round(ownToken.top10Percent)}%`,
          },
          { label: 'Lookalikes', value: lookalikes ? `${lookalikes}, ${riskyChecked} risky` : 'None found' },
        ]
      : []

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
            backgroundColor: colors.bg,
            borderColor: colors.line,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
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
            contentContainerStyle={{ gap: 12, padding: 18, paddingBottom: bottom + 28, paddingTop: 12 }}
            showsVerticalScrollIndicator={false}
          >
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10 }}>
              <Press
                accessibilityLabel="Close"
                accessibilityRole="button"
                onPress={onClose}
                style={{
                  alignItems: 'center',
                  backgroundColor: colors.surface,
                  borderRadius: 12,
                  height: 44,
                  justifyContent: 'center',
                  width: 44,
                }}
              >
                <Ionicons color={colors.ink} name="chevron-down" size={20} />
              </Press>
              <Avatar image={best.image} size={36} symbol={best.symbol} />
              <View style={{ flex: 1 }}>
                <Txt numberOfLines={1} variant="label">
                  {best.name}
                </Txt>
                <Txt numberOfLines={1} tone="muted" variant="caption">
                  {best.symbol}
                  {best.issuer
                    ? ` by ${best.issuer}`
                    : own?.label === 'Original'
                      ? lookalikes
                        ? `, original of ${lookalikes + 1}`
                        : ', original'
                      : ''}
                </Txt>
              </View>
              {price?.usd !== undefined ? (
                <ScanUiShare
                  closes={chart.data}
                  lookalikes={lookalikes}
                  price={price}
                  token={best}
                  verdict={own?.label}
                />
              ) : null}
            </View>

            <View style={{ alignItems: 'baseline', flexDirection: 'row', gap: 10 }}>
              <Txt adjustsFontSizeToFit numberOfLines={1} style={{ flexShrink: 1 }} variant="monoLarge">
                {price?.usd === undefined && isPending ? '…' : formatUsd(price?.usd)}
              </Txt>
              {change ? (
                <Txt tone={(price?.change24h ?? 0) >= 0 ? 'gain' : 'loss'} variant="mono">
                  {`${(price?.change24h ?? 0) >= 0 ? '▲' : '▼'} ${change.replace(/^[+-]/, '')}`}
                </Txt>
              ) : null}
            </View>

            {/* A warning comes before the button it is warning about. */}
            {query.kind !== 'asset' && own && own.label !== 'Original' ? (
              <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
                <Ionicons
                  color={own.label === 'Lookalike' ? colors.warn : colors.muted}
                  name={VERDICT_ICON[own.label]}
                  size={20}
                />
                <Txt style={{ flex: 1 }} tone={own.label === 'Lookalike' ? 'warn' : 'muted'} variant="small">
                  {[own.label, ...own.reasons].join(', ')}
                </Txt>
              </View>
            ) : null}

            {price?.usd ? (
              <View
                onLayout={({ nativeEvent }) => {
                  buyY.current = nativeEvent.layout.y
                }}
              >
                <TradePanel
                  asset={best}
                  assetUsd={price.usd}
                  initialSide={initialSide}
                  onFocusAmount={() => scroll.current?.scrollTo({ animated: true, y: Math.max(0, buyY.current - 12) })}
                />
              </View>
            ) : null}

            {chart.data && chart.data.length > 1 ? (
              <View style={{ gap: 2 }}>
                <Sparkline closes={chart.data} />
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Txt tone="muted" variant="caption">
                    Last 7 days
                  </Txt>
                  {high ? <Txt tone="muted" variant="caption">{`All-time high ${high}`}</Txt> : null}
                </View>
              </View>
            ) : high ? (
              <Txt tone="muted" variant="caption">{`All-time high ${high}`}</Txt>
            ) : null}

            {query.kind !== 'asset' && report.isPending ? (
              <Txt tone="muted" variant="small">
                Checking liquidity, age and holders…
              </Txt>
            ) : null}
            <ScanUiStats extra={facts} token={best} />

            {query.kind === 'asset' ? (
              <>
                <Pill tone="ink">Tokenized real-world asset</Pill>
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
                    <Txt tone={c.solanaMint ? 'gain' : 'muted'} variant="caption">
                      {c.solanaMint ? 'On Solana' : 'Other chains'}
                    </Txt>
                  </View>
                ))}
              </>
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
