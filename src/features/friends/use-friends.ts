import { useQuery } from '@tanstack/react-query'
import { useMemo, useSyncExternalStore } from 'react'

import { addFollow, followVersion, readFollows, removeFollow, subscribeFollows } from '@/features/friends/follow-store'
import { isFollowing } from '@/features/friends/follows'
import { rest } from '@/features/market/data-access/supabase-rest'
import type { Scan } from '@/features/market/data-access/use-spotted'
import { FUNCTIONS_URL } from '@/features/market/data-access/cg-get'
import { FriendlyError, responseError } from '@/features/core/errors'
import { useWallet } from '@/features/wallet/data-access/use-wallet'

/** The signed-in wallet's follow list, with follow and unfollow. Empty and inert when nobody is signed in. */
export function useFollows() {
  const { account } = useWallet()
  const me = account?.address
  const version = useSyncExternalStore(subscribeFollows, followVersion)
  // The store is read outside React, so the version has to be a dependency or the compiler caches a stale list.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const list = useMemo(() => (me ? readFollows(me) : []), [me, version])

  return {
    follow: (wallet: string) => me && addFollow(me, wallet),
    following: (wallet: string) => isFollowing(list, wallet),
    list,
    me,
    unfollow: (wallet: string) => me && removeFollow(me, wallet),
  }
}

/** Verified spots from the people you follow. Unverified ones are never shown here, so nobody can pose as a friend. */
export function useFriendsSpots(wallets: string[]) {
  return useQuery({
    enabled: wallets.length > 0,
    queryFn: () =>
      rest<Scan[]>(`scans?select=*&verified=eq.true&wallet=in.(${wallets.join(',')})&order=created_at.desc&limit=50`),
    queryKey: ['friends-spots', wallets],
    refetchInterval: 30_000,
  })
}

/** One person's recent verified spots, for their profile. */
export function useWalletSpots(wallet: string) {
  return useQuery({
    queryFn: () => rest<Scan[]>(`scans?select=*&verified=eq.true&wallet=eq.${wallet}&order=created_at.desc&limit=20`),
    queryKey: ['wallet-spots', wallet],
  })
}

export function useActiveScanners() {
  return useQuery({
    queryFn: () => rest<{ spots: number; wallet: string }[]>('active_scanners_24h?select=wallet,spots'),
    queryKey: ['active-scanners'],
    staleTime: 60_000,
  })
}

export type Found = { address: string; name?: string }

/** Finds a person by .skr name or by address. Names go through the server; an address needs no lookup. */
export async function findPerson(search: { address: string } | { name: string }): Promise<Found> {
  if ('address' in search) return { address: search.address }
  const response = await fetch(`${FUNCTIONS_URL}/seeker`, {
    body: JSON.stringify({ name: search.name }),
    headers: { 'content-type': 'application/json' },
    method: 'POST',
  })
  if (response.status === 404) throw new FriendlyError(`${search.name} is not registered.`)
  if (!response.ok) throw responseError(response.status, null, 'Could not look that name up. Try again.')
  return (await response.json()) as Found
}
