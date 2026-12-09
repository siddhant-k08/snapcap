import { createMMKV } from 'react-native-mmkv'

import { follow, unfollow } from '@/features/friends/follows'

// The follow list is a filter on public spots, so it lives on the phone, per signed-in wallet.
const storage = createMMKV({ id: 'snapcap-friends' })
const listeners = new Set<() => void>()
let version = 0

const keyFor = (me: string) => `follows:${me}`

function changed() {
  version += 1
  listeners.forEach((listener) => listener())
}

export const followVersion = () => version
export function subscribeFollows(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function readFollows(me: string): string[] {
  try {
    const list = JSON.parse(storage.getString(keyFor(me)) ?? '[]')
    return Array.isArray(list) ? list.filter((w): w is string => typeof w === 'string') : []
  } catch {
    return []
  }
}

function write(me: string, list: string[]) {
  storage.set(keyFor(me), JSON.stringify(list))
  changed()
}

export const addFollow = (me: string, wallet: string) => write(me, follow(readFollows(me), wallet, me))
export const removeFollow = (me: string, wallet: string) => write(me, unfollow(readFollows(me), wallet))
