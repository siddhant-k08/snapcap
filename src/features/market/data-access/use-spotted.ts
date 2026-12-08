import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { rest } from '@/features/market/data-access/supabase-rest'
import { scanRow, type ScanRow } from '@/features/market/portfolio'
import type { Candidate, Query } from '@/features/market/resolve'

export interface Scan extends ScanRow {
  created_at: string
  id: number
}

const FEED = ['spotted']

export function useSpotted() {
  return useQuery({
    queryFn: () => rest<Scan[]>('scans?select=*&order=created_at.desc&limit=50'),
    queryKey: FEED,
    refetchInterval: 30_000,
  })
}

/** Adds a scan to the public feed. Failures are ignored: the feed is a bonus, not part of scanning. */
export function useRecordScan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (scan: { best: Candidate; query: Query; wallet: string | undefined }) =>
      rest<void>('scans', {
        body: JSON.stringify(scanRow(scan)),
        headers: { prefer: 'return=minimal' },
        method: 'POST',
      }),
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
