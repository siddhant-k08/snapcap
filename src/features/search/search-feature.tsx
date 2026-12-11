import Ionicons from '@expo/vector-icons/Ionicons'
import { useState } from 'react'
import { RefreshControl, ScrollView, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { formatChange, formatUsd } from '@/features/scan/ui/format'
import type { Selection } from '@/features/scan/ui/scan-ui-label'
import { ScanUiSheet } from '@/features/scan/ui/scan-ui-sheet'
import { Avatar } from '@/features/ui/avatar'
import { FONT, useColors } from '@/features/ui/colors'
import { Press } from '@/features/ui/press'
import { Card, DOCK_HEIGHT } from '@/features/ui/screen'
import { Txt } from '@/features/ui/text'

import type { SearchRow } from './search'
import { clearRecent, saveRecent, useRecent, useSearch, useTrendingCoins, useTrendingPools } from './use-search'

function Row({ first, onPress, row }: { first: boolean; onPress: () => void; row: SearchRow }) {
  const colors = useColors()
  const change = formatChange(row.change24h)

  return (
    <Press
      accessibilityRole="button"
      onPress={onPress}
      scale={0.985}
      style={{
        alignItems: 'center',
        borderTopColor: colors.line,
        borderTopWidth: first ? 0 : 1,
        flexDirection: 'row',
        gap: 12,
        paddingHorizontal: 16,
        paddingVertical: 12,
      }}
    >
      <Avatar image={row.best.image} size={36} symbol={row.symbol} />
      <View style={{ flex: 1 }}>
        <Txt numberOfLines={1} variant="label">
          {row.name}
        </Txt>
        <Txt numberOfLines={1} tone="muted" variant="small">
          {row.symbol}
        </Txt>
      </View>
      {row.usd !== undefined ? (
        <View style={{ alignItems: 'flex-end' }}>
          <Txt variant="mono">{formatUsd(row.usd)}</Txt>
          {change ? (
            <Txt tone={(row.change24h ?? 0) >= 0 ? 'gain' : 'loss'} style={{ fontSize: 12 }} variant="mono">
              {change}
            </Txt>
          ) : null}
        </View>
      ) : (
        <Ionicons color={colors.faint} name="chevron-forward" size={18} />
      )}
    </Press>
  )
}

function Group({
  action,
  onOpen,
  rows,
  title,
}: {
  action?: { label: string; onPress: () => void }
  onOpen: (row: SearchRow) => void
  rows: SearchRow[]
  title: string
}) {
  if (!rows.length) return null
  return (
    <View style={{ gap: 10 }}>
      <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt tone="muted" variant="label">
          {title}
        </Txt>
        {action ? (
          <Press accessibilityRole="button" hitSlop={12} onPress={action.onPress}>
            <Txt tone="link" variant="small">
              {action.label}
            </Txt>
          </Press>
        ) : null}
      </View>
      <Card padded={false}>
        {rows.map((row, index) => (
          <Row first={index === 0} key={row.key} onPress={() => onOpen(row)} row={row} />
        ))}
      </Card>
    </View>
  )
}

/** The Search tab: anything CoinGecko knows, by name, ticker or mint, opened in the same sheet as a scan. */
export function SearchFeature() {
  const colors = useColors()
  const { top } = useSafeAreaInsets()
  const [text, setText] = useState('')
  const [selection, setSelection] = useState<Selection>()
  const results = useSearch(text)
  const recent = useRecent()
  const trending = useTrendingCoins()
  const hot = useTrendingPools()
  const typing = !!results.kind
  const found = results.coins.length + results.tokens.length + results.stocks.length

  const open = (row: SearchRow) => {
    saveRecent(row)
    setSelection({ best: row.best, query: row.open })
  }

  return (
    <View style={{ backgroundColor: colors.bg, flex: 1 }}>
      <ScrollView
        contentContainerStyle={{
          gap: 20,
          paddingBottom: DOCK_HEIGHT + 32,
          paddingHorizontal: 20,
          paddingTop: top + 12,
        }}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        refreshControl={
          typing ? undefined : (
            <RefreshControl
              colors={[colors.accent]}
              onRefresh={() => {
                void trending.refetch()
                void hot.refetch()
              }}
              progressBackgroundColor={colors.surface}
              refreshing={trending.isRefetching || hot.isRefetching}
              tintColor={colors.accent}
            />
          )
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={{ gap: 6 }}>
          <Txt variant="title">Search</Txt>
          <Txt tone="muted">Any coin, Solana token or tokenized stock, by name, ticker or mint.</Txt>
        </View>

        <View
          style={{
            alignItems: 'center',
            backgroundColor: colors.raised,
            borderColor: colors.line,
            borderRadius: 18,
            borderWidth: 1,
            flexDirection: 'row',
            gap: 10,
            height: 52,
            paddingHorizontal: 16,
          }}
        >
          <Ionicons color={colors.muted} name="search" size={18} />
          <TextInput
            accessibilityLabel="Search coins, tokens and stocks"
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={setText}
            placeholder="WIF, Tesla or a mint address"
            placeholderTextColor={colors.faint}
            returnKeyType="search"
            style={{ color: colors.ink, flex: 1, fontFamily: FONT.regular, fontSize: 16, padding: 0 }}
            value={text}
          />
          {text ? (
            <Press
              accessibilityLabel="Clear search"
              accessibilityRole="button"
              hitSlop={12}
              onPress={() => setText('')}
            >
              <Ionicons color={colors.muted} name="close-circle" size={20} />
            </Press>
          ) : null}
        </View>

        {typing ? (
          <>
            <Group onOpen={open} rows={results.coins} title="Coins" />
            <Group onOpen={open} rows={results.tokens} title="Solana tokens" />
            <Group onOpen={open} rows={results.stocks} title="Tokenized stocks" />
            {results.isPending && !found ? (
              <Txt tone="muted">Searching…</Txt>
            ) : results.isError && !found ? (
              <Txt tone="loss">Search is unavailable right now. Try again in a moment.</Txt>
            ) : !results.isPending && !found ? (
              <Txt tone="muted">{`Nothing matches “${text.trim()}”. Try a ticker like WIF, or paste a mint address.`}</Txt>
            ) : null}
          </>
        ) : (
          <>
            <Group action={{ label: 'Clear', onPress: clearRecent }} onOpen={open} rows={recent} title="Recent" />
            <Group onOpen={open} rows={trending.data ?? []} title="Trending on CoinGecko" />
            <Group onOpen={open} rows={hot.data ?? []} title="Hot on Solana today" />
            {trending.isPending && hot.isPending ? <Txt tone="muted">Loading what’s trending…</Txt> : null}
          </>
        )}
      </ScrollView>
      {selection ? <ScanUiSheet onClose={() => setSelection(undefined)} record={false} selection={selection} /> : null}
    </View>
  )
}
