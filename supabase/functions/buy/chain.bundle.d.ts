import type { Asset, Prepared, PreparedSell } from './handler.ts'

export function createTrader(options: {
  get: (path: string) => Promise<unknown>
  rpcUrl: string
  secretKey: Uint8Array
}): Promise<{
  prepare: (asset: Asset, buyer: string, lamports: bigint) => Promise<Prepared>
  prepareSell: (asset: Asset, seller: string, amount: bigint) => Promise<PreparedSell>
}>
