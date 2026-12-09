import type { Profile } from './handler.ts'

export function createLookup(rpcUrl: string): (wallet: string) => Promise<Profile>
