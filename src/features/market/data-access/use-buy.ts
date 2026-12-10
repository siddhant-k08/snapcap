import {
  assertIsSignature,
  getBase58Decoder,
  getBase64Encoder,
  getTransactionDecoder,
  type GetBlockHeightApi,
  type GetSignatureStatusesApi,
  type Rpc,
} from '@solana/kit'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'

import { bookBuy, bookKey, bookSell } from '@/features/market/data-access/book-store'
import { FUNCTIONS_URL } from '@/features/market/data-access/cg-get'
import type { Candidate } from '@/features/market/resolve'
import { FriendlyError, responseError } from '@/features/core/errors'

export interface Bought {
  amount: number
  signature: string
}

async function confirmSignature(
  rpc: Rpc<GetBlockHeightApi & GetSignatureStatusesApi>,
  signature: string,
  lastValidBlockHeight: bigint,
) {
  assertIsSignature(signature)
  let expired = false
  let networkErrors = 0
  for (;;) {
    try {
      const {
        value: [status],
      } = await rpc.getSignatureStatuses([signature]).send()
      // A transaction that landed and failed still has a confirmation status, so check the error first.
      if (status?.err) throw new ChainError('The purchase failed on chain.')
      if (status?.confirmationStatus === 'confirmed' || status?.confirmationStatus === 'finalized') return
      if (expired) throw new ChainError('The purchase expired before it was confirmed. Try again.')
      expired = (await rpc.getBlockHeight({ commitment: 'confirmed' }).send()) > lastValidBlockHeight
    } catch (error) {
      // Network calls can fail for a moment as the app returns from the wallet; keep polling through that.
      if (error instanceof ChainError || ++networkErrors > 10) throw error
    }
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
}

class ChainError extends Error {}

// Covers the SOL sent plus a new token account's rent and fees.
const BUY_OVERHEAD_LAMPORTS = 3_000_000n

export interface Sold {
  /** SOL received, in lamports. */
  lamports: bigint
  signature: string
}

const assetBody = (asset: Candidate) => ({
  coinId: asset.coinId,
  name: asset.name,
  solanaMint: asset.solanaMint,
  symbol: asset.symbol,
})

/** Prepares a trade on the backend, has the wallet sign and send it, and waits until it lands. */
function useTrade() {
  const { account, client, signAndSendTransaction } = useMobileWallet()

  async function prepare(body: object, failure: string) {
    const response = await fetch(`${FUNCTIONS_URL}/buy`, {
      body: JSON.stringify(body),
      headers: { 'content-type': 'application/json' },
      method: 'POST',
    })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) throw responseError(response.status, result, result.error ?? failure)
    return result
  }

  async function signAndConfirm(wire: string, lastValidBlockHeight: string) {
    const transaction = getTransactionDecoder().decode(getBase64Encoder().encode(wire))
    const slot = await client.rpc.getSlot({ commitment: 'confirmed' }).send()
    const sent = await signAndSendTransaction(transaction as Parameters<typeof signAndSendTransaction>[0], slot)
    const signature = getBase58Decoder().decode(Array.isArray(sent) ? sent[0] : sent)
    await confirmSignature(client.rpc, signature, BigInt(lastValidBlockHeight))
    return signature
  }

  async function balance() {
    if (!account) throw new FriendlyError('Sign in on the Wallet tab first.')
    return (await client.rpc.getBalance(account.address, { commitment: 'confirmed' }).send()).value
  }

  return { account, balance, prepare, signAndConfirm }
}

function useRefreshWallet() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['get-balance'] }),
      queryClient.invalidateQueries({ queryKey: ['holdings'] }),
    ])
}

/** Buys a devnet mirror of the asset at its live price: the backend signs as mint authority, the wallet pays. */
export function useBuy(asset: Candidate) {
  const { account, balance, prepare, signAndConfirm } = useTrade()
  const refresh = useRefreshWallet()

  return useMutation({
    mutationFn: async (lamports: bigint): Promise<Bought> => {
      if (!account) throw new FriendlyError('Sign in on the Wallet tab to buy.')

      // The wallet reports a short balance only as an invalid payload, so check first.
      if ((await balance()) < lamports + BUY_OVERHEAD_LAMPORTS) {
        throw new FriendlyError(
          `Not enough devnet SOL. You need about ${Number(lamports + BUY_OVERHEAD_LAMPORTS) / 1e9} SOL.`,
        )
      }

      const body = await prepare(
        { asset: assetBody(asset), buyer: account.address, lamports: String(lamports) },
        'Could not prepare the purchase.',
      )
      const signature = await signAndConfirm(body.transaction, body.lastValidBlockHeight)
      // Cost at the price the server minted at, so the book matches what actually happened.
      const units = BigInt(body.amount)
      const key = bookKey(asset)
      if (key) bookBuy(account.address, key, units, (Number(units) / 10 ** body.decimals) * body.assetUsd)
      return { amount: Number(body.amount) / 10 ** body.decimals, signature }
    },
    onSuccess: refresh,
  })
}

// Selling only needs the network fee from the seller's own SOL.
const SELL_FEE_LAMPORTS = 10_000n

/** Sells devnet mirror tokens back at the live price: the wallet burns them, the treasury pays SOL. */
export function useSell(asset: Candidate) {
  const { account, balance, prepare, signAndConfirm } = useTrade()
  const refresh = useRefreshWallet()

  return useMutation({
    mutationFn: async (units: bigint): Promise<Sold> => {
      if (!account) throw new FriendlyError('Sign in on the Wallet tab to sell.')
      if ((await balance()) < SELL_FEE_LAMPORTS) {
        throw new FriendlyError('You need a little devnet SOL for the network fee.')
      }

      const body = await prepare(
        { amount: String(units), asset: assetBody(asset), buyer: account.address, side: 'sell' },
        'Could not prepare the sale.',
      )
      const signature = await signAndConfirm(body.transaction, body.lastValidBlockHeight)
      const key = bookKey(asset)
      if (key) bookSell(account.address, key, units)
      return { lamports: BigInt(body.lamports), signature }
    },
    onSuccess: refresh,
  })
}
