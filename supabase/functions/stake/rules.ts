// The staking rules and sums: plain values in, plain values out. Chain access lives elsewhere.
import { mintAmount, RESERVE } from '../buy/build.ts'

/** Smallest and largest stake by its SOL value: 0.001 to 0.25 SOL. */
export const MIN_STAKE = 1_000_000n
export const MAX_STAKE = 250_000_000n

export type StakeProblem = 'more than held' | 'not held' | 'too large' | 'too small' | 'treasury low'

/** Why a stake cannot go ahead, or undefined when it can. `lamports` is the SOL the treasury would put in the pool. */
export function stakeProblem({
  amount,
  held,
  lamports,
  treasury,
}: {
  amount: bigint
  held: bigint
  lamports: bigint
  treasury: bigint
}): StakeProblem | undefined {
  if (held <= 0n) return 'not held'
  if (amount > held) return 'more than held'
  if (lamports > MAX_STAKE) return 'too large'
  if (lamports < MIN_STAKE) return 'too small'
  if (treasury - lamports < RESERVE) return 'treasury low'
  return undefined
}

export interface Pool {
  lastUpdateEpoch: bigint
  supply: bigint
  total: bigint
}

/** Reads the three numbers needed from an SPL stake pool account (offsets of `StakePool` up to `last_update_epoch`). */
export function decodePool(data: Uint8Array): Pool {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  return {
    lastUpdateEpoch: view.getBigUint64(274, true),
    supply: view.getBigUint64(266, true),
    total: view.getBigUint64(258, true),
  }
}

export const poolTokensFor = (lamports: bigint, { supply, total }: Pool) =>
  total > 0n ? (lamports * supply) / total : lamports

export const poolValue = (poolTokens: bigint, { supply, total }: Pool) =>
  supply > 0n ? (poolTokens * total) / supply : poolTokens

/**
 * What a position has earned: the rise in value of its pool tokens, before the pool's withdrawal fee (the treasury
 * absorbs that). `tokens` is the same gain in the staked token; zero means pay `lamports` as SOL instead.
 */
export function reward({
  pool,
  poolTokens,
  prices,
  staked,
}: {
  pool: Pool
  poolTokens: bigint
  prices?: { assetUsd: number; solUsd: number }
  staked: bigint
}) {
  const gain = poolValue(poolTokens, pool) - staked
  const lamports = gain > 0n ? gain : 0n
  let tokens = 0n
  if (lamports > 0n && prices) {
    try {
      tokens = mintAmount({ ...prices, lamports })
    } catch {
      // No usable price, or less than one base unit: the gain is paid in SOL.
    }
  }
  return { lamports, tokens }
}

/** Hours until the epoch ends, which is when the pool's price next rises. */
export function nextRewardHours({
  slotIndex,
  slotSeconds,
  slotsInEpoch,
}: {
  slotIndex: number
  slotSeconds: number
  slotsInEpoch: number
}) {
  return Math.max(1, Math.ceil(((slotsInEpoch - slotIndex) * slotSeconds) / 3600))
}
