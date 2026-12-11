import { useMutation, useQuery } from '@tanstack/react-query'

import { FriendlyError, responseError } from '@/features/core/errors'
import { FUNCTIONS_URL } from '@/features/market/data-access/cg-get'
import { assetBody, useRefreshWallet, useTrade } from '@/features/market/data-access/use-buy'
import { useHoldings } from '@/features/market/data-access/use-holdings'
import type { Candidate } from '@/features/market/resolve'
import { type Position, withStaked } from '@/features/market/stake'
import { useWallet } from '@/features/wallet/data-access/use-wallet'

interface Positions {
  nextRewardHours: number
  positions: Position[]
}

/** The wallet's stakes, as the backend reads them from their escrows, and when the pool next pays. */
export function usePositions() {
  const { account, chain } = useWallet()

  return useQuery({
    enabled: !!account,
    queryFn: async (): Promise<Positions> => {
      const response = await fetch(`${FUNCTIONS_URL}/stake`, {
        body: JSON.stringify({ action: 'positions', wallet: account!.address }),
        headers: { 'content-type': 'application/json' },
        method: 'POST',
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw responseError(response.status, result, result.error ?? 'Could not load your stakes.')
      return result
    },
    queryKey: ['positions', chain, account?.address],
    refetchInterval: 60_000,
  })
}

/** Everything the wallet owns: holdings plus whatever is staked. */
export function useFinds() {
  const holdings = useHoldings()
  const positions = usePositions()
  return {
    finds: withStaked(holdings.data?.holdings ?? [], positions.data?.positions ?? []),
    holdings,
    positions,
  }
}

// Staking and unstaking cost the user only the fee, plus a token account's rent if theirs was closed.
const STAKE_FEE_LAMPORTS = 10_000n
const UNSTAKE_LAMPORTS = 1_000_000n

export function useStake(asset: Candidate) {
  const { account, balance, prepare, signAndConfirm } = useTrade()
  const refresh = useRefreshWallet()

  return useMutation({
    mutationFn: async (units: bigint) => {
      if (!account) throw new FriendlyError('Sign in on the Wallet tab to stake.')
      if ((await balance()) < STAKE_FEE_LAMPORTS) {
        throw new FriendlyError('You need a little devnet SOL for the network fee.')
      }
      const body = await prepare(
        { action: 'stake', amount: String(units), asset: assetBody(asset), wallet: account.address },
        'Could not prepare the stake.',
        'stake',
      )
      return { signature: await signAndConfirm(body.transaction, body.lastValidBlockHeight), units }
    },
    onSuccess: refresh,
  })
}

export function useUnstake() {
  const { account, balance, prepare, signAndConfirm } = useTrade()
  const refresh = useRefreshWallet()

  return useMutation({
    mutationFn: async ({ id, symbol }: Position) => {
      if (!account) throw new FriendlyError('Sign in on the Wallet tab to unstake.')
      if ((await balance()) < UNSTAKE_LAMPORTS) {
        throw new FriendlyError('You need about 0.001 devnet SOL to unstake.')
      }
      const body = await prepare(
        { action: 'unstake', positionId: id, wallet: account.address },
        'Could not prepare the unstake.',
        'stake',
      )
      return {
        amount: BigInt(body.amount),
        rewardLamports: BigInt(body.rewardLamports),
        rewardTokens: BigInt(body.rewardTokens),
        signature: await signAndConfirm(body.transaction, body.lastValidBlockHeight),
        symbol,
      }
    },
    onSuccess: refresh,
  })
}
