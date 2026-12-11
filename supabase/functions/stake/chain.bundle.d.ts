import type { Asset } from '../buy/handler.ts'
import type { Deps, PositionRow, PreparedStake, PreparedUnstake } from './handler.ts'

export function createStaker(options: {
  get: (path: string) => Promise<unknown>
  rpcUrl: string
  secretKey: Uint8Array
}): Promise<{
  describe: Deps['describe']
  prepareStake: (asset: Asset, wallet: string, amount: bigint) => Promise<PreparedStake>
  prepareUnstake: (row: PositionRow) => Promise<PreparedUnstake>
}>
