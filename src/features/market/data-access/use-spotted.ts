import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { rest } from '@/features/market/data-access/supabase-rest'
import { postSpots } from '@/features/session/session-api'
import { scanRow, type ScanRow } from '@/features/market/portfolio'
import type { Candidate, Query } from '@/features/market/resolve'

export interface Scan extends ScanRow {
  created_at: string
  id: number
  /** Posted by a wallet that proved it signed in. Older spots are not. */
  verified: boolean
}

const FEED = ['spotted']
const REPEAT_MS = 60_000
const recentScans = new Map<string, number>()

export function useSpotted() {
  return useQuery({
    queryFn: () => rest<Scan[]>('scans?select=*&order=created_at.desc&limit=50'),
    queryKey: FEED,
    refetchInterval: 30_000,
  })
}

/**
 * Adds a scan to the public feed as the signed-in wallet. Without a session it waits on the phone and posts once the
 * wallet is verified. Failures are ignored: the feed is a bonus, not part of scanning.
 */
export function useRecordScan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (scan: { best: Candidate; query: Query; wallet: string | undefined }) => {
      // Reopening the same thing (or a dev reload) within a minute is not a new sighting.
      const key = `${scan.wallet}|${scan.query.kind}|${scan.query.query}`
      const now = Date.now()
      if (now - (recentScans.get(key) ?? 0) < REPEAT_MS) return
      if (!scan.wallet) return
      recentScans.set(key, now)
      const { wallet, ...row } = scanRow(scan)
      await postSpots(wallet!, { ...row, at: new Date(now).toISOString() })
    },
    onError: (error) => console.warn('Could not record scan', error),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FEED }),
  })
}

export function toSelection(scan: Scan) {
  const best: Candidate = {
    coinId: scan.coin_id ?? undefined,
    image: scan.image ?? undefined,
    name: scan.name,
    solanaMint: scan.solana_mint ?? undefined,
    symbol: scan.symbol,
  }
  return { best, query: { kind: scan.kind, query: scan.query } }
}
