import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { createMMKV } from 'react-native-mmkv'

import { cgGet } from '@/features/market/data-access/cg-get'
import { finite } from '@/features/scan/ui/format'

import { addRecent, coinRows, poolRows, type SearchRow, searchKind, stockRows, trendingCoins } from './search'

/** The text a moment after typing stops, so every keystroke is not a request. */
export function useDebounced(text: string, ms = 300) {
  const [value, setValue] = useState(text)
  useEffect(() => {
    const timer = setTimeout(() => setValue(text), ms)
    return () => clearTimeout(timer)
  }, [ms, text])
  return value
}

const pools = (query: string) =>
  `/onchain/search/pools?query=${encodeURIComponent(query)}&network=solana&include=base_token`

async function searchCoinsPriced(query: string) {
  const { coins = [] } = (await cgGet(`/search?query=${encodeURIComponent(query)}`)) as {
    coins?: Parameters<typeof coinRows>[0]
  }
  const rows = coinRows(coins)
  if (!rows.length) return rows
  const ids = rows.map((r) => r.best.coinId).join(',')
  // A missing price leaves the row without one; the search itself still answers.
  const prices = (await cgGet(`/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true`).catch(
    () => ({}),
  )) as Record<string, { usd?: number; usd_24h_change?: number }>
  return rows.map((r) => {
    const price = prices[r.best.coinId ?? '']
    return { ...r, change24h: finite(price?.usd_24h_change), usd: finite(price?.usd) }
  })
}

/** Search as you type: coins, Solana tokens and tokenized stocks for the same text. */
export function useSearch(text: string) {
  const query = useDebounced(text.trim())
  const kind = searchKind(query)

  const coins = useQuery({
    enabled: kind === 'text',
    queryFn: () => searchCoinsPriced(query),
    queryKey: ['search', 'coins', query],
    staleTime: 5 * 60_000,
  })
  const tokens = useQuery({
    enabled: !!kind,
    queryFn: () => cgGet(pools(query)) as Promise<Parameters<typeof poolRows>[0]>,
    queryKey: ['search', 'pools', query],
    staleTime: 2 * 60_000,
  })
  const rwas = useQuery({
    enabled: kind === 'text',
    queryFn: () => cgGet('/rwas/list') as Promise<Parameters<typeof stockRows>[0]>,
    queryKey: ['rwas', 'list'],
    staleTime: 60 * 60_000,
  })

  const known = useMemo(
    () => new Set((coins.data ?? []).flatMap((r) => (r.best.coinId ? [r.best.coinId] : []))),
    [coins.data],
  )
  return {
    coins: kind === 'text' ? (coins.data ?? []) : [],
    isError: coins.isError && tokens.isError,
    isPending: !!kind && (query !== text.trim() || coins.isFetching || tokens.isFetching),
    kind,
    stocks: kind === 'text' && rwas.data ? stockRows(rwas.data, query) : [],
    tokens: tokens.data ? poolRows(tokens.data, known) : [],
  }
}

export function useTrendingCoins() {
  return useQuery({
    queryFn: async () => trendingCoins((await cgGet('/search/trending')) as Parameters<typeof trendingCoins>[0]),
    queryKey: ['search', 'trending'],
    select: (rows) => rows.slice(0, 7),
    staleTime: 5 * 60_000,
  })
}

export function useTrendingPools() {
  return useQuery({
    queryFn: async () =>
      poolRows(
        (await cgGet('/onchain/networks/solana/trending_pools?include=base_token')) as Parameters<typeof poolRows>[0],
      ),
    queryKey: ['search', 'trending-pools'],
    staleTime: 2 * 60_000,
  })
}

// What you opened from Search, on this phone only.
const storage = createMMKV({ id: 'snapcap-search' })
const listeners = new Set<() => void>()
let version = 0

function readRecent(): SearchRow[] {
  try {
    return JSON.parse(storage.getString('recent') ?? '[]') as SearchRow[]
  } catch {
    return []
  }
}

function writeRecent(rows: SearchRow[]) {
  storage.set('recent', JSON.stringify(rows))
  version += 1
  listeners.forEach((listener) => listener())
}

/** Kept without its price, which would be stale by the next visit. */
export const saveRecent = ({ best, key, name, open, symbol }: SearchRow) =>
  writeRecent(addRecent(readRecent(), { best, key, name, open, symbol }))
export const clearRecent = () => writeRecent([])

/** Recent searches. Reads through the version so the compiler cannot cache a stale copy. */
export function useRecent(): SearchRow[] {
  const current = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => version,
  )
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => readRecent(), [current])
}
