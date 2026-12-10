import { useMemo, useSyncExternalStore } from 'react'
import { createMMKV } from 'react-native-mmkv'

import { type Book, recordBuy, recordSell } from '@/features/market/book'
import { useWallet } from '@/features/wallet/data-access/use-wallet'

// What each wallet paid for its tokens, on this phone only.
const storage = createMMKV({ id: 'snapcap-book' })
const listeners = new Set<() => void>()
let version = 0

function read(wallet: string): Book {
  try {
    return JSON.parse(storage.getString(`book:${wallet}`) ?? '{}') as Book
  } catch {
    return {}
  }
}

function write(wallet: string, book: Book) {
  storage.set(`book:${wallet}`, JSON.stringify(book))
  version += 1
  listeners.forEach((listener) => listener())
}

/** The mirror key a token is booked under: its CoinGecko id, else its Solana mint. Same as prices and holdings. */
export const bookKey = (token: { coinId?: string | null; solanaMint?: string | null }) =>
  token.coinId ?? token.solanaMint ?? undefined

export function bookBuy(wallet: string, key: string, units: bigint, costUsd: number) {
  write(wallet, recordBuy(read(wallet), key, units, costUsd))
}

export function bookSell(wallet: string, key: string, units: bigint) {
  write(wallet, recordSell(read(wallet), key, units))
}

/** The signed-in wallet's book. Reads through the version so the compiler cannot cache a stale copy. */
export function useBook(): Book {
  const { account } = useWallet()
  const wallet = account?.address
  const current = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => version,
  )
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => (wallet ? read(wallet) : {}), [wallet, current])
}
