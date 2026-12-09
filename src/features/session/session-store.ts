import { createMMKV } from 'react-native-mmkv'

import { enqueue, pending, type QueuedSpot } from '@/features/session/queue'

export interface Session {
  expiresAt: number
  token: string
}

const storage = createMMKV({ id: 'snapcap-session' })
const listeners = new Set<() => void>()
let version = 0

function changed() {
  version += 1
  listeners.forEach((listener) => listener())
}

/** For useSyncExternalStore: a number that changes whenever any session or queue does. */
export const sessionVersion = () => version
export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function read<T>(key: string): T | undefined {
  const raw = storage.getString(key)
  if (!raw) return undefined
  try {
    return JSON.parse(raw) as T
  } catch {
    return undefined
  }
}

/** A wallet's live session; an expired one reads as none. Sessions are per wallet, so switching wallets asks again. */
export function readSession(wallet: string): Session | undefined {
  const session = read<Session>(`session:${wallet}`)
  return session && session.expiresAt > Date.now() ? session : undefined
}

export function saveSession(wallet: string, session: Session) {
  storage.set(`session:${wallet}`, JSON.stringify(session))
  changed()
}

export function clearSession(wallet: string) {
  storage.remove(`session:${wallet}`)
  changed()
}

export function readQueue(wallet: string) {
  return pending(read<QueuedSpot[]>(`queue:${wallet}`) ?? [], Date.now())
}

export function writeQueue(wallet: string, queue: QueuedSpot[]) {
  if (queue.length) storage.set(`queue:${wallet}`, JSON.stringify(queue))
  else storage.remove(`queue:${wallet}`)
  changed()
}

export function addToQueue(wallet: string, spot: QueuedSpot) {
  const queue = enqueue(readQueue(wallet), spot, Date.now())
  writeQueue(wallet, queue)
  return queue
}
